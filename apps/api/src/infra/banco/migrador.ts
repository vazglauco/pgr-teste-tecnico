import { type MigrationProvider, type MigrationResultSet, Migrator } from 'kysely/migration';
import type { Banco } from './criar-banco.js';
import * as indices from './migracoes/0001-indices.js';

/**
 * Lista fixa de migrações, na ordem do nome. Uma lista explícita (em vez de ler a pasta)
 * funciona igual no código TypeScript, nos testes e no `dist/` compilado.
 */
const provedor: MigrationProvider = {
  async getMigrations() {
    return { '0001-indices': indices };
  },
};

/** Aplica todas as migrações pendentes. Pode ser repetido sem efeito (usa IF NOT EXISTS). */
export async function aplicarMigracoes(banco: Banco): Promise<MigrationResultSet> {
  const resultado = await new Migrator({ db: banco, provider: provedor }).migrateToLatest();
  if (resultado.error) {
    throw resultado.error instanceof Error ? resultado.error : new Error(String(resultado.error));
  }
  return resultado;
}
