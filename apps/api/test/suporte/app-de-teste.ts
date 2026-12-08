import 'reflect-metadata';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { inject } from 'vitest';
import { carregarConfiguracao } from '../../src/config/configuracao.js';
import { criarApp } from '../../src/criar-app.js';

/** Cria a aplicação completa apontando para o banco de teste, sem abrir porta. */
export async function criarAppDeTeste(sobrescrever: NodeJS.ProcessEnv = {}): Promise<NestFastifyApplication> {
  const config = carregarConfiguracao({ ...inject('bancoDeTeste'), LOG_LEVEL: 'silent', ...sobrescrever });
  const app = await criarApp(config);
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  return app;
}

export interface RespostaDeTeste<T = unknown> {
  status: number;
  corpo: T;
  cabecalhos: Record<string, string | string[] | number | undefined>;
}

/** Faz uma requisição em memória (sem rede), como um cliente HTTP faria. */
export async function chamar<T = unknown>(
  app: NestFastifyApplication,
  url: string,
  opcoes: { metodo?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH'; cabecalhos?: Record<string, string> } = {},
): Promise<RespostaDeTeste<T>> {
  const resposta = await app.inject({ method: opcoes.metodo ?? 'GET', url, headers: opcoes.cabecalhos });
  return { status: resposta.statusCode, corpo: resposta.json() as T, cabecalhos: resposta.headers };
}

/**
 * Quantas consultas ao banco `acao` fez, medido pelo contador do /health
 * (que mede tudo o que o processo enviou ao Postgres, inclusive nas respostas de erro).
 */
export async function consultasFeitasPor(
  app: NestFastifyApplication,
  acao: () => Promise<unknown>,
): Promise<number> {
  const lerContador = async (): Promise<number> =>
    (await chamar<{ consultasAcumuladas: number }>(app, '/health')).corpo.consultasAcumuladas;
  const antes = await lerContador();
  await acao();
  // O segundo /health também faz uma consulta (select 1): não conta
  return (await lerContador()) - antes - 1;
}
