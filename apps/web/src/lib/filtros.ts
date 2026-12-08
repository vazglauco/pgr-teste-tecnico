export const NIVEIS = ['N1', 'N2', 'N3', 'N4', 'N5'] as const;

export const TURNOS = [
  { valor: 'A', rotulo: 'A — manhã (6h às 14h)' },
  { valor: 'B', rotulo: 'B — tarde (14h às 22h)' },
  { valor: 'C', rotulo: 'C — noite (22h às 6h)' },
] as const;

export const PLANTAS = Array.from({ length: 12 }, (_, i) => i + 1);

export const OPCOES_FOTOS = [1, 3, 5, 10, 15, 20, 30];
export const FOTOS_PADRAO = 10;

/** Lê "fotos" da URL: inteiro de 1 a 30; qualquer outra coisa vira o padrão da API. */
export function lerFotos(texto: string | null): number {
  const n = Number(texto);
  return Number.isInteger(n) && n >= 1 && n <= 30 ? n : FOTOS_PADRAO;
}
