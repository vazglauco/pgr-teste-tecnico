import type { TestProject } from 'vitest/node';
import { subirBancoDeTeste } from './banco-de-teste.js';

export interface ConexaoBancoDeTeste {
  PGR_DB_HOST: string;
  PGR_DB_PORT: string;
  PGR_DB_NAME: string;
  PGR_DB_USER: string;
  PGR_DB_PASSWORD: string;
}

declare module 'vitest' {
  export interface ProvidedContext {
    bancoDeTeste: ConexaoBancoDeTeste;
  }
}

/**
 * Roda uma vez antes da suíte de integração: sobe o banco e entrega aos testes
 * a conexão, com os mesmos nomes de variável que a API lê (os do legado).
 * A função devolvida derruba o banco no fim.
 */
export default async function globalSetup(projeto: TestProject): Promise<() => Promise<void>> {
  const inicio = Date.now();
  const container = await subirBancoDeTeste();

  projeto.provide('bancoDeTeste', {
    PGR_DB_HOST: container.getHost(),
    PGR_DB_PORT: String(container.getPort()),
    PGR_DB_NAME: container.getDatabase(),
    PGR_DB_USER: container.getUsername(),
    PGR_DB_PASSWORD: container.getPassword(),
  });

  console.log(`Banco de teste pronto em ${((Date.now() - inicio) / 1000).toFixed(1)}s`);
  return async () => {
    await container.stop();
  };
}
