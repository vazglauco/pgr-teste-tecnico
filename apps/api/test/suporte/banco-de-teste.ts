import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import pg from 'pg';

/** Raiz do repositório, onde estão sql/schema.sql e sql/dados/. */
export const RAIZ_REPOSITORIO = resolve(import.meta.dirname, '../../../..');

/** Tabelas e colunas carregadas, na mesma ordem e com as mesmas colunas de scripts/carga.sh. */
const CARGA: Array<[tabela: string, colunas: string]> = [
  ['planta', 'id,nome,codigo,ativa'],
  ['pessoa', 'id,nome,email,cargo,planta_id'],
  ['pilar', 'id,descricao,ordem'],
  ['indicador', 'id,nome,unidade,meta,limite_verde,limite_amarelo'],
  [
    'reuniao',
    'id,planta_id,nivel,data_reuniao,dia_semana,inicio,fim,status,campo_timer_segundos,resumo_texto',
  ],
  ['reuniao_usuario', 'reuniao_id,pessoa_id,presente,papel'],
  ['reuniao_pilar', 'reuniao_id,pilar_id,timer_segundos,observacao'],
  [
    'indicador_valor',
    'id,planta_id,reuniao_id,indicador_id,periodo,real,acumulado,override_valor,origem,payload',
  ],
  ['meta_indicador', 'id,planta_id,indicador_id,periodo,valor,tipo_periodo'],
  ['dashboard_snapshot', 'id,planta_id,periodo,delay,speed_loss,waste,oee,kpi_json,recalculado'],
  ['plano_acao', 'id,reuniao_id,planta_id,dono_id,descricao,prazo,status,semaforo,concluido'],
  [
    'piap',
    'id,planta_id,reuniao_id,criado_por,problema,impacto,acao_imediata,top3,go_and_see,suporte_solicitado,status,criado_em',
  ],
  ['escalonamento', 'id,piap_id,nivel_origem,nivel_destino,campo_escalonado_id,motivo,criado_em'],
  ['comentario', 'id,entidade_tipo,entidade_id,pessoa_id,texto,criado_em'],
];

const PASTA_DADOS_NO_CONTAINER = '/dados';

/**
 * Sobe um Postgres 16 (a mesma imagem do docker-compose.yml), aplica o schema
 * oficial e carrega a massa oficial (seed 20261130), exatamente como a carga do teste.
 */
export async function subirBancoDeTeste(): Promise<StartedPostgreSqlContainer> {
  const container = await new PostgreSqlContainer('postgres:16-alpine')
    .withDatabase('pgr_teste')
    .withUsername('pgr_dev')
    .withPassword('pgr_dev_password')
    .withCopyDirectoriesToContainer([
      { source: resolve(RAIZ_REPOSITORIO, 'sql/dados'), target: PASTA_DADOS_NO_CONTAINER },
    ])
    .start();

  const cliente = new pg.Client({ connectionString: container.getConnectionUri() });
  await cliente.connect();
  try {
    await cliente.query(readFileSync(resolve(RAIZ_REPOSITORIO, 'sql/schema.sql'), 'utf8'));
    for (const [tabela, colunas] of CARGA) {
      await cliente.query(
        `COPY ${tabela}(${colunas}) FROM '${PASTA_DADOS_NO_CONTAINER}/${tabela}.csv' WITH (FORMAT csv, HEADER true, NULL '')`,
      );
    }
    await cliente.query('ANALYZE');
  } finally {
    await cliente.end();
  }
  return container;
}
