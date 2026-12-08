export type Turno = 'A' | 'B' | 'C';

const ALIAS_DE_TURNO: Record<string, Turno> = {
  A: 'A',
  MANHA: 'A',
  B: 'B',
  TARDE: 'B',
  C: 'C',
  NOITE: 'C',
};

/**
 * Interpreta o parâmetro `turno` de /api/reunioes (GerenciadorCrDigital.cs:160).
 * Valor ausente ou desconhecido é IGNORADO (sem filtro, sem erro), como no legado.
 */
export function interpretarTurno(texto: string | null | undefined): Turno | null {
  if (texto == null) return null;
  return ALIAS_DE_TURNO[texto.trim().toUpperCase()] ?? null;
}

/** Faixas pela hora de início da reunião: A = [6,14), B = [14,22), C = 22h em diante ou antes das 6h. */
export function horaPertenceAoTurno(hora: number, turno: Turno): boolean {
  switch (turno) {
    case 'A':
      return hora >= 6 && hora < 14;
    case 'B':
      return hora >= 14 && hora < 22;
    case 'C':
      return hora >= 22 || hora < 6;
  }
}
