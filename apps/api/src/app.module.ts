import { DynamicModule, Global, MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { CONFIGURACAO, type Configuracao } from './config/configuracao.js';
import { BancoModule } from './infra/banco/banco.module.js';
import { ContextoRequisicaoMiddleware } from './infra/contexto/contexto-requisicao.middleware.js';
import { EstatisticasService } from './infra/contexto/estatisticas.service.js';
import { DashboardModule } from './modulos/dashboard/dashboard.module.js';
import { EscalonamentosModule } from './modulos/escalonamentos/escalonamentos.module.js';
import { PiapsModule } from './modulos/piaps/piaps.module.js';
import { ReunioesModule } from './modulos/reunioes/reunioes.module.js';
import { SaudeController } from './modulos/saude/saude.controller.js';

/** Configuração e estatísticas disponíveis para toda a aplicação. */
@Global()
@Module({})
class NucleoModule {
  static com(config: Configuracao): DynamicModule {
    return {
      module: NucleoModule,
      providers: [{ provide: CONFIGURACAO, useValue: config }, EstatisticasService],
      exports: [CONFIGURACAO, EstatisticasService],
    };
  }
}

function moduloDeLog(config: Configuracao): DynamicModule {
  return LoggerModule.forRoot({
    pinoHttp: {
      level: config.log.nivel,
      // O id da requisição é gerado pelo Fastify (ver criar-app.ts)
      redact: ['req.headers.authorization', 'req.headers.cookie'],
      transport:
        config.log.formato === 'legivel'
          ? { target: 'pino-pretty', options: { singleLine: true, translateTime: 'SYS:HH:MM:ss' } }
          : undefined,
    },
  });
}

@Module({})
export class AppModule implements NestModule {
  static com(config: Configuracao): DynamicModule {
    return {
      module: AppModule,
      imports: [
        NucleoModule.com(config),
        moduloDeLog(config),
        BancoModule,
        ReunioesModule,
        DashboardModule,
        PiapsModule,
        EscalonamentosModule,
      ],
      controllers: [SaudeController],
    };
  }

  configure(consumidor: MiddlewareConsumer): void {
    consumidor.apply(ContextoRequisicaoMiddleware).forRoutes('*');
  }
}
