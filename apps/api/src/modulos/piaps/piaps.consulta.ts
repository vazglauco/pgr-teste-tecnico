import { Inject, Injectable } from '@nestjs/common';
import { jsonArrayFrom } from 'kysely/helpers/postgres';
import { BANCO, type Banco } from '../../infra/banco/banco.module.js';

export const LIMITE_PIAPS = 12;
/** Quantos comentários cada problema mostra (os mais recentes). */
export const COMENTARIOS_POR_PIAP = 5;

export interface FiltroDePiaps {
  status: string | null;
  top3: boolean | null;
}

/**
 * Lista de problemas (PIAP) em UMA consulta (legado: 1 + 4 por problema = 45).
 *
 * A página sai primeiro (filtros, ordem por id, limite 12); depois, por subconsulta correlacionada (`jsonArrayFrom`), os
 * escalonamentos de cada problema (índice por `piap_id`) e os 5 comentários mais recentes
 * (índice `entidade_tipo, entidade_id, criado_em desc, id desc`: o banco lê só 5 entradas).
 *
 * Ordem dos comentários: `criado_em desc, id desc`. O legado ordenava só por `criado_em`, e
 * como todos os comentários têm a mesma hora (12:30), os empatados no mesmo dia saíam em
 * ordem imprevisível; o id desempata e torna o resultado estável.
 */
@Injectable()
export class PiapsConsulta {
  constructor(@Inject(BANCO) private readonly banco: Banco) {}

  async listar(filtro: FiltroDePiaps) {
    return this.banco
      .with('pagina', (db) =>
        db
          .selectFrom('piap as x')
          .selectAll('x')
          .$if(filtro.status !== null, (qb) =>
            qb.where((eb) => eb(eb.fn<string>('upper', ['x.status']), '=', filtro.status as string)),
          )
          .$if(filtro.top3 !== null, (qb) => qb.where('x.top3', '=', filtro.top3))
          .orderBy('x.id')
          .limit(LIMITE_PIAPS),
      )
      .selectFrom('pagina as x')
      .leftJoin('pessoa as pe', 'pe.id', 'x.criado_por')
      .select((eb) => [
        'x.id',
        'x.planta_id',
        'x.reuniao_id',
        'x.criado_por',
        eb('pe.id', 'is not', null).as('autor_existe'),
        'pe.nome as autor_nome',
        'pe.cargo as autor_cargo',
        'x.problema',
        'x.impacto',
        'x.acao_imediata',
        'x.top3',
        'x.go_and_see',
        'x.suporte_solicitado',
        'x.status',
        'x.criado_em',
        jsonArrayFrom(
          eb
            .selectFrom('escalonamento as e')
            .select((eb2) => [
              'e.id',
              'e.nivel_origem',
              'e.nivel_destino',
              'e.campo_escalonado_id',
              'e.motivo',
              eb2.cast<string | null>('e.criado_em', 'text').as('criado_em'),
            ])
            .whereRef('e.piap_id', '=', 'x.id')
            .orderBy('e.id'),
        ).as('escalonamentos'),
        jsonArrayFrom(
          eb
            .selectFrom((eb2) =>
              eb2
                .selectFrom('comentario as c0')
                .selectAll('c0')
                .where('c0.entidade_tipo', '=', 'PIAP')
                .whereRef('c0.entidade_id', '=', 'x.id')
                .orderBy('c0.criado_em', 'desc')
                .orderBy('c0.id', 'desc')
                .limit(COMENTARIOS_POR_PIAP)
                .as('c'),
            )
            .leftJoin('pessoa as cp', 'cp.id', 'c.pessoa_id')
            .select((eb2) => [
              'c.id',
              'cp.nome as autor',
              'c.texto',
              eb2.cast<string | null>('c.criado_em', 'text').as('criado_em'),
            ])
            .orderBy('c.criado_em', 'desc')
            .orderBy('c.id', 'desc'),
        ).as('comentarios'),
      ])
      .orderBy('x.id')
      .execute();
  }
}

export type LinhaDePiap = Awaited<ReturnType<PiapsConsulta['listar']>>[number];
