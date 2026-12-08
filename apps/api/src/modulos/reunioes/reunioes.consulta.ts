import { Inject, Injectable } from '@nestjs/common';
import type { Nivel } from '@cr-digital/contratos';
import { type Expression, type ExpressionBuilder, type SqlBool, sql } from 'kysely';
import { jsonArrayFrom } from 'kysely/helpers/postgres';
import type { Turno } from '../../dominio/turno.js';
import { BANCO, type Banco } from '../../infra/banco/banco.module.js';
import type { TabelaReuniao } from '../../infra/banco/tabelas.js';

export const LIMITE_REUNIOES = 12;

export interface FiltroDeReunioes {
  plantaId: number | null;
  nivel: Nivel | null;
  turno: Turno | null;
}

/** Faixas de hora de início de cada turno (as mesmas de `horaPertenceAoTurno`). */
function condicaoDeTurno<DB extends { r: TabelaReuniao }>(
  eb: ExpressionBuilder<DB, 'r'>,
  turno: Turno,
): Expression<SqlBool> {
  const hora = sql<number>`extract(hour from ${eb.ref('r.inicio')})`;
  switch (turno) {
    case 'A':
      return eb.and([eb(hora, '>=', sql.lit(6)), eb(hora, '<', sql.lit(14))]);
    case 'B':
      return eb.and([eb(hora, '>=', sql.lit(14)), eb(hora, '<', sql.lit(22))]);
    case 'C':
      return eb.or([eb(hora, '>=', sql.lit(22)), eb(hora, '<', sql.lit(6))]);
  }
}

/**
 * Lista de reuniões em UMA consulta (legado: 1 + 5 por reunião = 61).
 *
 * Primeiro a página (filtro, ordem por id, limite), depois, só para essas linhas, a planta
 * e os totais por `LATERAL`: cada subconsulta usa um índice por `reuniao_id`, então o custo
 * depende de 12 reuniões e não do tamanho das tabelas. Os planos voltam como lista pequena
 * (concluído, status) para a regra de "em aberto" ficar numa função só (`planoEstaEmAberto`).
 *
 * O tipo de cada linha é inferido pelo Kysely a partir de `BancoCrDigital`; datas e horas
 * fora de JSON chegam como texto pelo parser de tipos do driver (`tipos-postgres.ts`).
 */
@Injectable()
export class ReunioesConsulta {
  constructor(@Inject(BANCO) private readonly banco: Banco) {}

  async listar(filtro: FiltroDeReunioes) {
    return this.banco
      .with('pagina', (db) =>
        db
          .selectFrom('reuniao as r')
          .selectAll('r')
          .$if(filtro.plantaId !== null, (qb) => qb.where('r.planta_id', '=', filtro.plantaId))
          .$if(filtro.nivel !== null, (qb) => qb.where('r.nivel', '=', filtro.nivel))
          .$if(filtro.turno !== null, (qb) => qb.where((eb) => condicaoDeTurno(eb, filtro.turno as Turno)))
          .orderBy('r.id')
          .limit(LIMITE_REUNIOES),
      )
      .selectFrom('pagina as r')
      .leftJoin('planta as p', 'p.id', 'r.planta_id')
      .innerJoinLateral(
        (eb) =>
          eb
            .selectFrom('reuniao_usuario as ru')
            .whereRef('ru.reuniao_id', '=', 'r.id')
            .select((eb2) => [
              eb2.cast<number>(eb2.fn.countAll(), 'integer').as('total_participantes'),
              eb2
                .cast<number>(eb2.fn.countAll().filterWhere('ru.presente', '=', true), 'integer')
                .as('total_presentes'),
            ])
            .as('pre'),
        (join) => join.onTrue(),
      )
      .innerJoinLateral(
        (eb) =>
          eb
            .selectFrom('piap as x')
            .whereRef('x.reuniao_id', '=', 'r.id')
            .select((eb2) => eb2.cast<number>(eb2.fn.countAll(), 'integer').as('total_piaps'))
            .as('pia'),
        (join) => join.onTrue(),
      )
      .select((eb) => [
        'r.id',
        'r.planta_id',
        'r.nivel',
        'r.data_reuniao',
        'r.dia_semana',
        'r.inicio',
        'r.fim',
        'r.status',
        'r.campo_timer_segundos',
        'r.resumo_texto',
        'p.nome as planta_nome',
        'p.codigo as planta_codigo',
        'pre.total_participantes',
        'pre.total_presentes',
        'pia.total_piaps',
        // Planos da reunião; a regra de "em aberto" é aplicada em `planoEstaEmAberto`.
        jsonArrayFrom(
          eb
            .selectFrom('plano_acao as a')
            .select(['a.concluido', 'a.status'])
            .whereRef('a.reuniao_id', '=', 'r.id'),
        ).as('planos'),
      ])
      .orderBy('r.id')
      .execute();
  }
}

export type LinhaDeReuniao = Awaited<ReturnType<ReunioesConsulta['listar']>>[number];
