/**
 * Converte número guardado como texto (`override_valor`, `meta_indicador.valor`).
 * Aceita ponto OU vírgula como separador decimal; qualquer outra coisa vira null.
 *
 * O legado usa `double.TryParse(NumberStyles.Any, InvariantCulture)` antes de trocar
 * a vírgula por ponto (MotorIndicadoresLegado.cs:844, GerenciadorCrDigital.cs:1216).
 * Com `NumberStyles.Any` a vírgula é separador de milhar, então "80,25" viraria 8025.
 * O bug é latente: na massa atual nenhum override tem vírgula (4.974 com ponto, 0 com vírgula).
 * Aqui a vírgula é sempre decimal (D14).
 */
const FORMATO_NUMERO = /^-?\d+([.,]\d+)?$/;

export function converterNumeroEmTexto(texto: string | null | undefined): number | null {
  if (texto == null) return null;
  const limpo = texto.trim();
  if (!FORMATO_NUMERO.test(limpo)) return null;
  return Number(limpo.replace(',', '.'));
}

/**
 * Valor que vai para o semáforo: o override, se for numérico; senão o realizado.
 * `real` nulo vira 0, como no legado (`ConverterDoubleLegado` / `LerDouble` devolvem 0.0).
 */
export function valorEfetivo(real: number | null, overrideTexto: string | null | undefined): number {
  return converterNumeroEmTexto(overrideTexto) ?? real ?? 0;
}
