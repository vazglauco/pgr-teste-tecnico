import { randomUUID } from 'node:crypto';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module.js';
import type { Configuracao } from './config/configuracao.js';
import { FiltroExcecoes } from './infra/http/filtro-excecoes.js';

const CABECALHO_ID = 'x-request-id';

/**
 * Monta a aplicação (usada pelo main.ts e pelos testes de integração).
 * Não abre a porta: quem chama decide entre `listen` e `inject`.
 */
export async function criarApp(config: Configuracao): Promise<NestFastifyApplication> {
  const adaptador = new FastifyAdapter({
    // "/health" e "/health/" são a mesma rota, como no legado
    routerOptions: { ignoreTrailingSlash: true },
    // Um id por requisição: vem do cliente (x-request-id) ou é gerado aqui.
    // Aparece em todas as linhas de log e volta no cabeçalho da resposta.
    requestIdHeader: CABECALHO_ID,
    genReqId: () => randomUUID(),
  });

  adaptador.getInstance().addHook('onRequest', async (requisicao, resposta) => {
    void resposta.header(CABECALHO_ID, requisicao.id);
    void resposta.header('x-content-type-options', 'nosniff');

    // A API só tem consultas. Como no legado, qualquer outro método recebe 405,
    // em qualquer caminho, antes mesmo de procurar a rota.
    if (requisicao.method !== 'GET') {
      return resposta.status(405).send({ erro: 'Método não permitido', metodo_recebido: requisicao.method });
    }
  });

  const app = await NestFactory.create<NestFastifyApplication>(AppModule.com(config), adaptador, {
    bufferLogs: true,
  });
  app.useLogger(app.get(Logger));
  app.useGlobalFilters(new FiltroExcecoes());
  app.enableShutdownHooks();
  return app;
}
