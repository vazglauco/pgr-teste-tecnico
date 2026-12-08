/**
 * KPIs detalhados de uma foto do painel (D4): no máximo uma medição por indicador,
 * a de maior id (a mais recente do dia), ordenadas por indicador_id.
 * O legado listava "até 8" sem ordem: escolha arbitrária em 80% dos dias e um indicador sumido em 2,2%.
 */
export function kpisDoSnapshot<T extends { id: number; indicador_id: number }>(medicoes: readonly T[]): T[] {
  const maisRecentePorIndicador = new Map<number, T>();
  for (const medicao of medicoes) {
    const atual = maisRecentePorIndicador.get(medicao.indicador_id);
    if (!atual || medicao.id > atual.id) maisRecentePorIndicador.set(medicao.indicador_id, medicao);
  }
  return [...maisRecentePorIndicador.values()].sort((a, b) => a.indicador_id - b.indicador_id);
}
