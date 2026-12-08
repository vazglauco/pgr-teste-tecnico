import { Kysely, PostgresDialect } from 'kysely';
import pg from 'pg';
import type { Configuracao } from '../../config/configuracao.js';
import type { BancoCrDigital } from './tabelas.js';
import { configurarTiposPostgres } from './tipos-postgres.js';

export type Banco = Kysely<BancoCrDigital>;

/**
 * Cria o acesso ao banco: uma instância de Kysely com um pool de conexões.
 * É usada pela API e pelo comando `npm run migrar`, para que os dois falem
 * com o banco exatamente do mesmo jeito (mesma configuração PGR_DB_*).
 *
 * @param aoConsultar chamada a cada consulta enviada ao banco (com sucesso ou erro);
 *                    a API usa para contar `consultas_sql`.
 */
export function criarBanco(config: Configuracao, aoConsultar?: () => void): Banco {
  configurarTiposPostgres();
  const pool = new pg.Pool({
    host: config.banco.host,
    port: config.banco.porta,
    database: config.banco.nome,
    user: config.banco.usuario,
    password: config.banco.senha,
    max: config.banco.poolMaximo,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 30_000,
    statement_timeout: 15_000,
    application_name: 'cr-digital-api',
  });
  return new Kysely<BancoCrDigital>({
    dialect: new PostgresDialect({ pool }),
    log: aoConsultar ? () => aoConsultar() : undefined,
  });
}
