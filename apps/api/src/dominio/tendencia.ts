/**
 * Tendência de um snapshot, lida do `kpi_json` (já objeto, vem de jsonb).
 *
 * Se existe a chave `tendencia`, vale ela (ou "ESTAVEL" se não for texto não vazio: o legado
 * NÃO cai para `trend` nesse caso). Só sem `tendencia` olha `trend`. Igual a MotorIndicadoresLegado.cs:195-218.
 *
 * Não reproduzo o fallback do legado que compara o OEE com o snapshot anterior (:220): ele só roda
 * quando o JSON não parseia, o que é impossível em jsonb (D14). Na massa, 100% dos snapshots têm `tendencia`.
 */
export function tendenciaDoSnapshot(kpiJson: unknown): string {
  const padrao = 'ESTAVEL';
  if (typeof kpiJson !== 'object' || kpiJson === null || Array.isArray(kpiJson)) return padrao;
  const objeto = kpiJson as Record<string, unknown>;
  const chave = 'tendencia' in objeto ? 'tendencia' : 'trend' in objeto ? 'trend' : null;
  if (chave === null) return padrao;
  const valor = objeto[chave];
  return typeof valor === 'string' && valor.trim() !== '' ? valor : padrao;
}
