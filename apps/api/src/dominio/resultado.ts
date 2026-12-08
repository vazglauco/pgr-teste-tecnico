import type { RespostaErro } from '@cr-digital/contratos';

/** Resultado de uma validação: nunca lança; a rota (fase 3) transforma o erro em 400. */
export type Resultado<T> = { ok: true; valor: T } | { ok: false; erro: RespostaErro };

export const sucesso = <T>(valor: T): Resultado<T> => ({ ok: true, valor });
export const falha = (erro: RespostaErro): Resultado<never> => ({ ok: false, erro });
