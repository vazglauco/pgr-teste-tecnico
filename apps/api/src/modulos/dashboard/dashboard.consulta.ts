import { Inject, Injectable } from '@nestjs/common';
import { jsonArrayFrom } from 'kysely/helpers/postgres';
import { BANCO, type Banco } from '../../infra/banco/banco.module.js';

/**
 * Painel da planta em 2 consultas (legado: 96 com 10 fotos, 272 com 30).
 *
 * 1. a planta (decide o 404);
 * 2. as N fotos mais recentes, cada uma com, por subconsulta correlacionada (`jsonArrayFrom`), as medições do dia e as metas
 *    do dia da planta. Tudo o que depende do dia (D4, D5) sai de índices por
 *    `(planta_id, periodo, ...)`, então o custo cresce com N fotos e não com as tabelas.
 *
 * Por que 2 e não 1: um `LEFT JOIN` da planta com as fotos devolveria a planta repetida em
 * cada linha e, sem fotos, uma linha com tudo nulo; duas consultas simples são mais claras e
 * seguem a meta do plano. Por que não "uma consulta por foto": é o N+1 do legado.
 *
 * A medição de cada indicador é a de maior id do dia (`DISTINCT ON` com índice em
 * `indicador_id, id desc`), o que resolve o D4 no banco, sem trazer as 3 a 51 medições do dia.
 * As metas do dia voltam todas (no máximo ~4 por indicador) e a regra do D5 é aplicada
 * em `escolherMeta`.
 */
@Injectable()
export class DashboardConsulta {
  constructor(@Inject(BANCO) private readonly banco: Banco) {}

  async buscarPlanta(id: number) {
    return this.banco
      .selectFrom('planta')
      .select(['id', 'nome', 'codigo'])
      .where('id', '=', id)
      .executeTakeFirst();
  }

  async buscarSnapshots(plantaId: number, quantidade: number) {
    return this.banco
      .with('recentes', (db) =>
        db
          .selectFrom('dashboard_snapshot as s')
          .selectAll('s')
          .where('s.planta_id', '=', plantaId)
          .orderBy('s.periodo', 'desc')
          .orderBy('s.id', 'desc')
          .limit(quantidade),
      )
      .selectFrom('recentes as s')
      .select((eb) => [
        's.id',
        's.planta_id',
        's.periodo',
        's.delay',
        's.speed_loss',
        's.waste',
        's.oee',
        's.kpi_json',
        's.recalculado',
        // A medição mais recente de cada indicador no dia (D4), já com a definição do indicador.
        jsonArrayFrom(
          eb
            .selectFrom('indicador_valor as iv')
            .innerJoin('indicador as i', 'i.id', 'iv.indicador_id')
            .distinctOn('iv.indicador_id')
            .select([
              'iv.id',
              'iv.indicador_id',
              'iv.real',
              'iv.acumulado',
              'iv.override_valor',
              'iv.origem',
              'i.nome',
              'i.unidade',
              'i.meta',
              'i.limite_verde',
              'i.limite_amarelo',
            ])
            // O `inner join` com `indicador` garante a chave, mas a coluna é anulável no schema.
            .$narrowType<{ indicador_id: number }>()
            .whereRef('iv.planta_id', '=', 's.planta_id')
            .whereRef('iv.periodo', '=', 's.periodo')
            .orderBy('iv.indicador_id')
            .orderBy('iv.id', 'desc'),
        ).as('medicoes'),
        jsonArrayFrom(
          eb
            .selectFrom('meta_indicador as mi')
            .select(['mi.id', 'mi.indicador_id', 'mi.valor', 'mi.tipo_periodo'])
            .whereRef('mi.planta_id', '=', 's.planta_id')
            .whereRef('mi.periodo', '=', 's.periodo'),
        ).as('metas'),
      ])
      .orderBy('s.periodo', 'desc')
      .orderBy('s.id', 'desc')
      .execute();
  }
}

export type LinhaDePlanta = NonNullable<Awaited<ReturnType<DashboardConsulta['buscarPlanta']>>>;
export type LinhaDeSnapshot = Awaited<ReturnType<DashboardConsulta['buscarSnapshots']>>[number];
/** Medição mais recente de um indicador no dia, já com a definição do indicador. */
export type MedicaoDoDia = LinhaDeSnapshot['medicoes'][number];
