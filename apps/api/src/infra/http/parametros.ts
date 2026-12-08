/** Parâmetro de query como o Fastify entrega: texto, ou lista quando a chave se repete. */
export type ParametroDeQuery = string | string[] | undefined;

/**
 * `?nivel=N1&nivel=N2` chega como lista. O legado (HttpListener) devolve os valores
 * repetidos juntos com vírgula ("N1,N2"), e é esse texto que ele valida (e rejeita).
 * Fazer igual mantém a mesma resposta 400 para quem repete a chave.
 */
export function textoDeQuery(valor: ParametroDeQuery): string | undefined {
  return Array.isArray(valor) ? valor.join(',') : valor;
}
