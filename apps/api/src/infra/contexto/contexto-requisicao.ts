import { AsyncLocalStorage } from 'node:async_hooks';

/**
 * Dados que acompanham uma requisição do começo ao fim, sem precisar
 * passá-los de função em função: o instante de início e quantas consultas
 * ao banco ela já fez. Alimentam os campos `tempo_ms` e `consultas_sql`
 * do contrato.
 */
interface ContextoRequisicao {
  inicio: bigint;
  consultas: number;
}

const armazenamento = new AsyncLocalStorage<ContextoRequisicao>();

export function executarNoContexto<T>(fn: () => T): T {
  return armazenamento.run({ inicio: process.hrtime.bigint(), consultas: 0 }, fn);
}

export function registrarConsulta(): void {
  const contexto = armazenamento.getStore();
  if (contexto) contexto.consultas += 1;
}

export function consultasNaRequisicao(): number {
  return armazenamento.getStore()?.consultas ?? 0;
}

export function tempoDecorridoMs(): number {
  const contexto = armazenamento.getStore();
  if (!contexto) return 0;
  return Math.round(Number(process.hrtime.bigint() - contexto.inicio) / 1_000_000);
}

/** Os dois campos de diagnóstico que as respostas carregam (`tempo_ms` e `consultas_sql`). */
export function diagnosticoDaRequisicao(): { tempo_ms: number; consultas_sql: number } {
  return { tempo_ms: tempoDecorridoMs(), consultas_sql: consultasNaRequisicao() };
}
