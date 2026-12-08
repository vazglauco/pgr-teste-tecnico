import { converterNumeroEmTexto } from './numero.js';

export interface LinhaDeMeta {
  id: number;
  valor: string | null;
  tipo_periodo: string | null;
}

export interface MetaEscolhida {
  meta: number;
  tipo_periodo: string;
}

const PRIORIDADE = ['DIA', 'MES', 'TRIMESTRE', 'ANO'];

/** Posição na prioridade; tipo desconhecido fica depois de ANO. */
const posicao = (tipo: string): number => {
  const i = PRIORIDADE.indexOf(tipo);
  return i === -1 ? PRIORIDADE.length : i;
};

/**
 * Meta do indicador num dia (D5). O legado pegava `LIMIT 1` sem ordem, então o tipo variava ao acaso.
 * Vale DIA > MES > TRIMESTRE > ANO; empate, o maior id. Se o valor escolhido não é numérico,
 * usa a meta padrão mas mantém o tipo da linha (MotorIndicadoresLegado.cs:305).
 * Sem linhas: meta padrão, tipo "DIA".
 */
export function escolherMeta(linhas: readonly LinhaDeMeta[], metaPadrao: number): MetaEscolhida {
  let escolhida: { linha: LinhaDeMeta; tipo: string } | undefined;
  for (const linha of linhas) {
    const tipo = (linha.tipo_periodo ?? '').trim().toUpperCase() || 'DIA';
    if (
      !escolhida ||
      posicao(tipo) < posicao(escolhida.tipo) ||
      (posicao(tipo) === posicao(escolhida.tipo) && linha.id > escolhida.linha.id)
    ) {
      escolhida = { linha, tipo };
    }
  }
  if (!escolhida) return { meta: metaPadrao, tipo_periodo: 'DIA' };
  return { meta: converterNumeroEmTexto(escolhida.linha.valor) ?? metaPadrao, tipo_periodo: escolhida.tipo };
}
