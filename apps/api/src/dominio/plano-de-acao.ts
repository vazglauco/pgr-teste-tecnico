export interface PlanoDeAcao {
  concluido: boolean;
  status: string | null;
}

/**
 * Plano em aberto: não concluído E status (em maiúsculas) diferente de CONCLUIDO e CANCELADO.
 * Igual ao legado (GerenciadorCrDigital.cs:306-315): status nulo vale "", e não há trim.
 */
export function planoEstaEmAberto(plano: PlanoDeAcao): boolean {
  if (plano.concluido) return false;
  const status = (plano.status ?? '').toUpperCase();
  return status !== 'CONCLUIDO' && status !== 'CANCELADO';
}
