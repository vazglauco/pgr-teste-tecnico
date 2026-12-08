import { Inject, Injectable } from '@nestjs/common';
import type { Nivel } from '@cr-digital/contratos';
import { BANCO, type Banco } from '../../infra/banco/banco.module.js';

export const LIMITE_ESCALONAMENTOS = 15;

export interface FiltroDeEscalonamentos {
  nivelOrigem: Nivel | null;
  nivelDestino: Nivel | null;
}

/**
 * Trilha de escalonamentos em UMA consulta (legado: 1 + 2 por escalonamento, mais os saltos
 * da cadeia e a planta = 20 a 28).
 *
 * São dois `LEFT JOIN` pela chave primária, só para as 15 linhas da página: o problema do
 * escalonamento e o escalonamento anterior. Os saltos seguintes da cadeia, que o legado
 * percorria só para uma estatística em memória que ninguém lê, não são buscados.
 */
@Injectable()
export class EscalonamentosConsulta {
  constructor(@Inject(BANCO) private readonly banco: Banco) {}

  async listar(filtro: FiltroDeEscalonamentos) {
    return this.banco
      .with('pagina', (db) =>
        db
          .selectFrom('escalonamento as e')
          .selectAll('e')
          .$if(filtro.nivelOrigem !== null, (qb) => qb.where('e.nivel_origem', '=', filtro.nivelOrigem))
          .$if(filtro.nivelDestino !== null, (qb) => qb.where('e.nivel_destino', '=', filtro.nivelDestino))
          .orderBy('e.id')
          .limit(LIMITE_ESCALONAMENTOS),
      )
      .selectFrom('pagina as e')
      .leftJoin('piap as p', 'p.id', 'e.piap_id')
      .leftJoin('escalonamento as a', (join) =>
        join.onRef('a.id', '=', 'e.campo_escalonado_id').on('e.campo_escalonado_id', '>', 0),
      )
      .select((eb) => [
        'e.id',
        'e.piap_id',
        'e.nivel_origem',
        'e.nivel_destino',
        'e.campo_escalonado_id',
        'e.motivo',
        'e.criado_em',
        eb('p.id', 'is not', null).as('piap_existe'),
        'p.problema as piap_problema',
        'p.status as piap_status',
        'p.planta_id as piap_planta_id',
        'a.id as anterior_id',
        'a.nivel_origem as anterior_nivel_origem',
        'a.nivel_destino as anterior_nivel_destino',
      ])
      .orderBy('e.id')
      .execute();
  }
}

export type LinhaDeEscalonamento = Awaited<ReturnType<EscalonamentosConsulta['listar']>>[number];
