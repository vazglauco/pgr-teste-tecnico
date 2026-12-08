import { Global, Inject, Module, OnApplicationShutdown } from '@nestjs/common';
import { Kysely, PostgresDialect } from 'kysely';
import pg from 'pg';
import { CONFIGURACAO, type Configuracao } from '../../config/configuracao.js';
import { registrarConsulta } from '../contexto/contexto-requisicao.js';
import { EstatisticasService } from '../contexto/estatisticas.service.js';
import type { BancoCrDigital } from './tabelas.js';
import { configurarTiposPostgres } from './tipos-postgres.js';

export const BANCO = Symbol('BANCO');
export type Banco = Kysely<BancoCrDigital>;

/**
 * Uma única instância de Kysely com um pool de conexões para toda a aplicação.
 * É o oposto do legado, que abria e fechava uma conexão a cada consulta
 * (achado 1 da auditoria).
 */
@Global()
@Module({
  providers: [
    {
      provide: BANCO,
      inject: [CONFIGURACAO, EstatisticasService],
      useFactory: (config: Configuracao, estatisticas: EstatisticasService): Banco => {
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
          // Conta cada consulta enviada ao banco (com sucesso ou erro):
          // alimenta `consultas_sql` e o /health
          log: () => {
            registrarConsulta();
            estatisticas.registrarConsulta();
          },
        });
      },
    },
  ],
  exports: [BANCO],
})
export class BancoModule implements OnApplicationShutdown {
  constructor(@Inject(BANCO) private readonly banco: Banco) {}

  /** Fecha as conexões do pool quando a aplicação é desligada. */
  async onApplicationShutdown(): Promise<void> {
    await this.banco.destroy();
  }
}
