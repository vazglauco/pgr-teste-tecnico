import { inject } from 'vitest';
import pg from 'pg';

/**
 * Consulta o banco de teste direto, sem passar pela API, para conferir as respostas
 * com um SQL escrito de outro jeito (independente do usado pelas rotas).
 */
export async function consultarBanco<T extends object>(
  texto: string,
  parametros: unknown[] = [],
): Promise<T[]> {
  const conexao = inject('bancoDeTeste');
  const cliente = new pg.Client({
    host: conexao.PGR_DB_HOST,
    port: Number(conexao.PGR_DB_PORT),
    database: conexao.PGR_DB_NAME,
    user: conexao.PGR_DB_USER,
    password: conexao.PGR_DB_PASSWORD,
  });
  await cliente.connect();
  try {
    return (await cliente.query(texto, parametros)).rows as T[];
  } finally {
    await cliente.end();
  }
}
