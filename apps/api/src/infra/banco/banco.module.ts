import { Global, Inject, Module, OnApplicationShutdown } from '@nestjs/common';
import { CONFIGURACAO, type Configuracao } from '../../config/configuracao.js';
import { registrarConsulta } from '../contexto/contexto-requisicao.js';
import { EstatisticasService } from '../contexto/estatisticas.service.js';
import { type Banco, criarBanco } from './criar-banco.js';

export const BANCO = Symbol('BANCO');
export type { Banco } from './criar-banco.js';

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
      // Conta cada consulta enviada ao banco: alimenta `consultas_sql` e o /health
      useFactory: (config: Configuracao, estatisticas: EstatisticasService): Banco =>
        criarBanco(config, () => {
          registrarConsulta();
          estatisticas.registrarConsulta();
        }),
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
