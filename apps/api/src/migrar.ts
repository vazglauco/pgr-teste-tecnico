import { existsSync } from 'node:fs';
import { carregarConfiguracao, ConfiguracaoInvalida } from './config/configuracao.js';
import { criarBanco } from './infra/banco/criar-banco.js';
import { aplicarMigracoes } from './infra/banco/migrador.js';

/** `npm run migrar -w apps/api`: aplica as migrações (índices) no banco configurado. */
async function migrar(): Promise<void> {
  if (existsSync('.env')) process.loadEnvFile('.env');

  const banco = criarBanco(carregarConfiguracao());
  try {
    const { results } = await aplicarMigracoes(banco);
    if (!results || results.length === 0) console.log('Nenhuma migração pendente.');
    for (const r of results ?? []) console.log(`${r.status}: ${r.migrationName}`);
  } finally {
    await banco.destroy();
  }
}

migrar().catch((erro: unknown) => {
  console.error(erro instanceof ConfiguracaoInvalida ? erro.message : erro);
  process.exit(1);
});
