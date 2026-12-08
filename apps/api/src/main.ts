import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { carregarConfiguracao, ConfiguracaoInvalida } from './config/configuracao.js';
import { criarApp } from './criar-app.js';

async function iniciar(): Promise<void> {
  // Em desenvolvimento, lê o .env da pasta da API, se existir
  if (existsSync('.env')) process.loadEnvFile('.env');

  const config = carregarConfiguracao();
  const app = await criarApp(config);
  await app.listen({ port: config.porta, host: '0.0.0.0' });
}

iniciar().catch((erro: unknown) => {
  if (erro instanceof ConfiguracaoInvalida) {
    console.error(erro.message);
  } else {
    console.error('Falha ao iniciar a API', erro);
  }
  process.exit(1);
});
