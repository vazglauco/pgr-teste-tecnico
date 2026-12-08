import { Inject, Injectable } from '@nestjs/common';
import { jsonArrayFrom } from 'kysely/helpers/postgres';
import { BANCO, type Banco } from '../../infra/banco/banco.module.js';

/**
 * Resumo de uma reunião em UMA consulta (legado: 28 a 33).
 *
 * A reunião é uma linha só; cada parte (participantes, pilares, indicadores, planos com
 * comentários, problemas com escalonamentos, comentários) vem como uma lista JSON montada
 * por subconsulta correlacionada (`jsonArrayFrom`), que usa índice por `reuniao_id`/`entidade_id`.
 * Uma consulta só, porque o banco já devolve cada parte pronta e agrupada: não há
 * produto cartesiano (um join único entre as partes multiplicaria as linhas).
 *
 * Ordem (o legado não ordenava; saía na ordem física): participantes por pessoa, pilares por
 * `ordem`, medições, planos, problemas, escalonamentos e comentários por id. É a ordem que o
 * gabarito já mostra, agora garantida.
 *
 * Datas dentro das listas JSON levam `cast(... as text)`: o JSON do Postgres as escreveria em
 * ISO com "T", e o contrato quer `yyyy-MM-dd HH:mm:ss`. Fora do JSON, o parser de tipos do
 * driver já devolve o texto cru. O tipo de retorno é inferido pelo Kysely.
 */
@Injectable()
export class ResumoConsulta {
  constructor(@Inject(BANCO) private readonly banco: Banco) {}

  async buscar(id: number) {
    return this.banco
      .selectFrom('reuniao as r')
      .leftJoin('planta as p', 'p.id', 'r.planta_id')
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
        eb('p.id', 'is not', null).as('planta_existe'),
        jsonArrayFrom(
          eb
            .selectFrom('reuniao_usuario as ru')
            .leftJoin('pessoa as pe', 'pe.id', 'ru.pessoa_id')
            .select(['ru.pessoa_id', 'pe.nome', 'pe.email', 'pe.cargo', 'ru.presente', 'ru.papel'])
            .whereRef('ru.reuniao_id', '=', 'r.id')
            .orderBy('ru.pessoa_id'),
        ).as('participantes'),
        jsonArrayFrom(
          eb
            .selectFrom('reuniao_pilar as rp')
            .leftJoin('pilar as pi', 'pi.id', 'rp.pilar_id')
            .select(['rp.pilar_id', 'pi.descricao', 'pi.ordem', 'rp.timer_segundos', 'rp.observacao'])
            .whereRef('rp.reuniao_id', '=', 'r.id')
            .orderBy('pi.ordem')
            .orderBy('rp.pilar_id'),
        ).as('pilares'),
        jsonArrayFrom(
          eb
            .selectFrom('indicador_valor as iv')
            .leftJoin('indicador as i', 'i.id', 'iv.indicador_id')
            .select((eb2) => [
              'iv.id',
              'iv.indicador_id',
              eb2.cast<string | null>('iv.periodo', 'text').as('periodo'),
              'iv.real',
              'iv.acumulado',
              'iv.override_valor',
              'iv.origem',
              'i.nome',
              'i.unidade',
              'i.limite_verde',
              'i.limite_amarelo',
              eb2('i.id', 'is not', null).as('indicador_existe'),
            ])
            .whereRef('iv.reuniao_id', '=', 'r.id')
            .orderBy('iv.id'),
        ).as('indicadores'),
        jsonArrayFrom(
          eb
            .selectFrom('plano_acao as a')
            .leftJoin('pessoa as d', 'd.id', 'a.dono_id')
            .select((eb2) => [
              'a.id',
              'a.dono_id',
              'd.nome as dono_nome',
              'd.cargo as dono_cargo',
              eb2('d.id', 'is not', null).as('dono_existe'),
              'a.descricao',
              eb2.cast<string | null>('a.prazo', 'text').as('prazo'),
              'a.status',
              'a.semaforo',
              'a.concluido',
              jsonArrayFrom(
                eb2
                  .selectFrom('comentario as c')
                  .select((eb3) => [
                    'c.texto',
                    eb3.cast<string | null>('c.criado_em', 'text').as('criado_em'),
                  ])
                  .where('c.entidade_tipo', '=', 'PLANO')
                  .whereRef('c.entidade_id', '=', 'a.id')
                  .orderBy('c.id'),
              ).as('comentarios'),
            ])
            .whereRef('a.reuniao_id', '=', 'r.id')
            .orderBy('a.id'),
        ).as('planos'),
        jsonArrayFrom(
          eb
            .selectFrom('piap as x')
            .select((eb2) => [
              'x.id',
              'x.criado_por',
              'x.problema',
              'x.impacto',
              'x.acao_imediata',
              'x.top3',
              'x.go_and_see',
              'x.suporte_solicitado',
              'x.status',
              eb2.cast<string | null>('x.criado_em', 'text').as('criado_em'),
              jsonArrayFrom(
                eb2
                  .selectFrom('escalonamento as e')
                  .select(['e.id', 'e.nivel_origem', 'e.nivel_destino', 'e.campo_escalonado_id', 'e.motivo'])
                  .whereRef('e.piap_id', '=', 'x.id')
                  .orderBy('e.id'),
              ).as('escalonamentos'),
            ])
            .whereRef('x.reuniao_id', '=', 'r.id')
            .orderBy('x.id'),
        ).as('piaps'),
        jsonArrayFrom(
          eb
            .selectFrom('comentario as c')
            .leftJoin('pessoa as pc', 'pc.id', 'c.pessoa_id')
            .select((eb2) => [
              'c.id',
              'pc.nome as autor',
              'c.texto',
              eb2.cast<string | null>('c.criado_em', 'text').as('criado_em'),
            ])
            .where('c.entidade_tipo', '=', 'REUNIAO')
            .whereRef('c.entidade_id', '=', 'r.id')
            .orderBy('c.id'),
        ).as('comentarios'),
      ])
      .where('r.id', '=', id)
      .executeTakeFirst();
  }
}

export type LinhaDeResumo = NonNullable<Awaited<ReturnType<ResumoConsulta['buscar']>>>;
