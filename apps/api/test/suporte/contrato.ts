import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { RAIZ_REPOSITORIO } from './banco-de-teste.js';

/**
 * Comparação de contrato com o gabarito do legado (D1 e D9).
 *
 * O "formato" de uma resposta é a sua estrutura: quais campos existem,
 * de que tipo é cada um e como são os itens das listas. Dois JSONs com
 * valores diferentes mas a mesma estrutura têm o mesmo formato.
 */

const PASTA_GABARITO = resolve(RAIZ_REPOSITORIO, 'docs/auditoria/baseline/respostas');

export function carregarGabarito<T = unknown>(nome: string): T {
  return JSON.parse(readFileSync(resolve(PASTA_GABARITO, `${nome}.json`), 'utf8')) as T;
}

type Formato =
  | { tipo: 'desconhecido' } // null ou lista vazia: não dá para saber o tipo
  | { tipo: 'string' | 'number' | 'boolean' }
  | { tipo: 'lista'; item: Formato }
  | { tipo: 'objeto'; campos: Record<string, Formato> };

const DESCONHECIDO: Formato = { tipo: 'desconhecido' };

export function formatoDe(valor: unknown): Formato {
  if (valor === null || valor === undefined) return DESCONHECIDO;
  if (Array.isArray(valor)) {
    return { tipo: 'lista', item: valor.map(formatoDe).reduce(juntar, DESCONHECIDO) };
  }
  if (typeof valor === 'object') {
    const campos: Record<string, Formato> = {};
    for (const [chave, v] of Object.entries(valor)) campos[chave] = formatoDe(v);
    return { tipo: 'objeto', campos };
  }
  const tipo = typeof valor;
  if (tipo === 'string' || tipo === 'number' || tipo === 'boolean') return { tipo };
  throw new Error(`Tipo não suportado no contrato: ${tipo}`);
}

/** Junta o formato de dois itens da mesma lista (o que um não informa, o outro completa). */
function juntar(a: Formato, b: Formato): Formato {
  if (a.tipo === 'desconhecido') return b;
  if (b.tipo === 'desconhecido') return a;
  if (a.tipo === 'lista' && b.tipo === 'lista') return { tipo: 'lista', item: juntar(a.item, b.item) };
  if (a.tipo === 'objeto' && b.tipo === 'objeto') {
    const campos: Record<string, Formato> = { ...a.campos };
    for (const [chave, f] of Object.entries(b.campos))
      campos[chave] = campos[chave] ? juntar(campos[chave], f) : f;
    return { tipo: 'objeto', campos };
  }
  return a;
}

/**
 * Lista as diferenças de formato entre a resposta atual e o gabarito.
 * Lista vazia = mesmo formato. Um campo nulo (ou lista vazia) em um dos lados
 * é aceito, porque não informa o tipo.
 */
export function diferencasDeFormato(atual: unknown, gabarito: unknown): string[] {
  const diferencas: string[] = [];
  comparar(formatoDe(atual), formatoDe(gabarito), '$', diferencas);
  return diferencas;
}

function comparar(atual: Formato, esperado: Formato, caminho: string, diferencas: string[]): void {
  if (atual.tipo === 'desconhecido' || esperado.tipo === 'desconhecido') return;
  if (atual.tipo !== esperado.tipo) {
    diferencas.push(`${caminho}: esperado ${esperado.tipo}, recebido ${atual.tipo}`);
    return;
  }
  if (atual.tipo === 'lista' && esperado.tipo === 'lista') {
    comparar(atual.item, esperado.item, `${caminho}[]`, diferencas);
    return;
  }
  if (atual.tipo === 'objeto' && esperado.tipo === 'objeto') {
    for (const chave of Object.keys(esperado.campos)) {
      if (!(chave in atual.campos)) diferencas.push(`${caminho}.${chave}: campo ausente`);
    }
    for (const chave of Object.keys(atual.campos)) {
      const campoEsperado = esperado.campos[chave];
      if (!campoEsperado) {
        diferencas.push(`${caminho}.${chave}: campo a mais`);
        continue;
      }
      comparar(atual.campos[chave] as Formato, campoEsperado, `${caminho}.${chave}`, diferencas);
    }
  }
}

const CAMPOS_DE_DIAGNOSTICO = ['tempo_ms', 'consultas_sql'];

/** Cópia da resposta sem `tempo_ms` e `consultas_sql`, que mudam a cada chamada. */
export function semDiagnostico<T extends object>(resposta: T): Omit<T, 'tempo_ms' | 'consultas_sql'> {
  return Object.fromEntries(
    Object.entries(resposta).filter(([chave]) => !CAMPOS_DE_DIAGNOSTICO.includes(chave)),
  ) as Omit<T, 'tempo_ms' | 'consultas_sql'>;
}

/**
 * Lista onde as chaves de um objeto aparecem em ordem diferente da do gabarito (D1: a ordem
 * dos campos também é contrato). Percorre listas item a item, até o menor tamanho.
 */
export function chavesForaDeOrdem(atual: unknown, gabarito: unknown, caminho = '$'): string[] {
  if (Array.isArray(atual) && Array.isArray(gabarito)) {
    const comuns = Math.min(atual.length, gabarito.length);
    return Array.from({ length: comuns }, (_, i) =>
      chavesForaDeOrdem(atual[i], gabarito[i], `${caminho}[${i}]`),
    ).flat();
  }
  if (atual && gabarito && typeof atual === 'object' && typeof gabarito === 'object') {
    const a = atual as Record<string, unknown>;
    const g = gabarito as Record<string, unknown>;
    const diferencas =
      Object.keys(a).join(',') === Object.keys(g).join(',')
        ? []
        : [`${caminho}: ordem ${Object.keys(a).join(',')} (esperado ${Object.keys(g).join(',')})`];
    for (const chave of Object.keys(g)) {
      if (chave in a) diferencas.push(...chavesForaDeOrdem(a[chave], g[chave], `${caminho}.${chave}`));
    }
    return diferencas;
  }
  return [];
}
