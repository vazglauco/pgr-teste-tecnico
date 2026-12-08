import type { Snapshot } from '@cr-digital/contratos';

export interface DiaDeFotos {
  /** Data "yyyy-MM-dd" (o `periodo` das fotos do grupo). */
  dia: string;
  fotos: Snapshot[];
}

/**
 * Agrupa as fotos do painel por dia (D3), sem reordenar: os dias aparecem na
 * ordem em que o primeiro registro de cada um surge na lista da API, e as
 * fotos de cada dia mantêm a ordem original (mais recente primeiro).
 */
export function agruparFotosPorDia(snapshots: readonly Snapshot[]): DiaDeFotos[] {
  const grupos = new Map<string, Snapshot[]>();
  for (const foto of snapshots) {
    const existente = grupos.get(foto.periodo);
    if (existente) existente.push(foto);
    else grupos.set(foto.periodo, [foto]);
  }
  return Array.from(grupos, ([dia, fotos]) => ({ dia, fotos }));
}
