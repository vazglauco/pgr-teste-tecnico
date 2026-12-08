/**
 * Formatação pt-BR.
 *
 * As datas da API são texto sem fuso ("yyyy-MM-dd" e "yyyy-MM-dd HH:mm:ss").
 * Por isso são formatadas por texto, nunca com `new Date()`: interpretar
 * "2026-12-31" como UTC e exibir no fuso local mostraria 30/12.
 */

const PADRAO_DATA = /^(\d{4})-(\d{2})-(\d{2})/;
const PADRAO_HORA = /^\d{4}-\d{2}-\d{2}[ T](\d{2}):(\d{2})/;

const formatadorNumero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });

/** "2026-12-31" → "31/12/2026". Texto fora do padrão volta como veio. */
export function formatarData(texto: string | null | undefined): string {
  if (!texto) return '—';
  const m = PADRAO_DATA.exec(texto);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : texto;
}

/** "2026-12-31 14:05:00" → "31/12/2026 14:05". */
export function formatarDataHora(texto: string | null | undefined): string {
  if (!texto) return '—';
  const data = PADRAO_DATA.exec(texto);
  const hora = PADRAO_HORA.exec(texto);
  if (!data || !hora) return texto;
  return `${data[3]}/${data[2]}/${data[1]} ${hora[1]}:${hora[2]}`;
}

/** "2026-12-31 14:05:00" → "14:05". */
export function formatarHora(texto: string | null | undefined): string {
  if (!texto) return '—';
  const m = PADRAO_HORA.exec(texto);
  return m ? `${m[1]}:${m[2]}` : texto;
}

/** 11.7 → "11,7"; 1234.5 → "1.234,5". */
export function formatarNumero(valor: number | null | undefined): string {
  if (valor === null || valor === undefined || Number.isNaN(valor)) return '—';
  return formatadorNumero.format(valor);
}

/** Número com a unidade da API: (80.25, "%") → "80,25%"; (3, "min") → "3 min". */
export function formatarValor(valor: number | null | undefined, unidade: string | null | undefined): string {
  const numero = formatarNumero(valor);
  if (numero === '—' || !unidade) return numero;
  return unidade === '%' ? `${numero}%` : `${numero} ${unidade}`;
}

/** Segundos → "mm:ss" (953 → "15:53"). Passa de 60 minutos sem virar hora. */
export function formatarMinutosSegundos(segundos: number): string {
  const total = Math.max(0, Math.round(segundos));
  const mm = String(Math.floor(total / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

/** Rótulos que levam acento: o banco guarda os códigos sem acento ("CONCLUIDA", "NAO_INICIADO"). */
const ROTULOS_COM_ACENTO: Record<string, string> = {
  CONCLUIDA: 'Concluída',
  CONCLUIDO: 'Concluído',
  NAO_INICIADO: 'Não iniciado',
  EM_ANALISE: 'Em análise',
  ESTAVEL: 'Estável',
};

/** "EM_TRATATIVA" → "Em tratativa"; "CONCLUIDA" → "Concluída". */
export function formatarRotulo(texto: string | null | undefined): string {
  if (!texto) return '—';
  const comAcento = ROTULOS_COM_ACENTO[texto.toUpperCase()];
  if (comAcento) return comAcento;
  const minusculo = texto.replace(/_/g, ' ').toLowerCase();
  return minusculo.charAt(0).toUpperCase() + minusculo.slice(1);
}

export function pluralizar(quantidade: number, singular: string, plural: string): string {
  return `${formatarNumero(quantidade)} ${quantidade === 1 ? singular : plural}`;
}
