import type { Nivel } from '@cr-digital/contratos';
import { falha, sucesso, type Resultado } from './resultado.js';

/** Maior valor das colunas `integer` do Postgres. */
const MAIOR_INTEGER = 2147483647n;

/**
 * Id vindo da URL. Formato válido (só dígitos) mas acima de `integer` não existe na base:
 * a rota responde vazio/404 sem mandar o número ao Postgres, que daria erro de faixa.
 * O legado dava 500 no dashboard (int.Parse estoura) e passava o número cru ao SQL (D14).
 */
export type IdDeParametro = { tipo: 'id'; id: number } | { tipo: 'inexistente' };

const SOMENTE_DIGITOS = /^[0-9]+$/;
const NIVEL = /^N[1-5]$/;
const STATUS = /^[A-Z0-9_]+$/;
const INTEIRO_COM_SINAL = /^[+-]?\d+$/;

const vazio = (texto: string | null | undefined): boolean => texto == null || texto.trim() === '';

function lerId(textoLimpo: string): IdDeParametro {
  // BigInt aceita zeros à esquerda ("007" vale 7) e números de qualquer tamanho.
  const numero = BigInt(textoLimpo);
  return numero > MAIOR_INTEGER ? { tipo: 'inexistente' } : { tipo: 'id', id: Number(numero) };
}

function validarIdObrigatorio(texto: string | null | undefined, mensagem: string): Resultado<IdDeParametro> {
  const limpo = texto?.trim() ?? '';
  return SOMENTE_DIGITOS.test(limpo) ? sucesso(lerId(limpo)) : falha({ erro: mensagem });
}

function validarNivel(
  texto: string | null | undefined,
  erro: () => ReturnType<typeof falha>,
): Resultado<Nivel | null> {
  if (vazio(texto)) return sucesso(null);
  const nivel = texto!.trim().toUpperCase();
  return NIVEL.test(nivel) ? sucesso(nivel as Nivel) : erro();
}

/** `plantaId` de /api/reunioes (GerenciadorCrDigital.cs ~113). Vazio = sem filtro (null). */
export function validarPlantaIdDeReunioes(texto: string | null | undefined): Resultado<IdDeParametro | null> {
  if (vazio(texto)) return sucesso(null);
  const limpo = texto!.trim();
  if (!SOMENTE_DIGITOS.test(limpo)) return falha({ erro: 'plantaId inválido', valor_recebido: texto! });
  return sucesso(lerId(limpo));
}

/** `nivel` de /api/reunioes. */
export function validarNivelDeReuniao(texto: string | null | undefined): Resultado<Nivel | null> {
  return validarNivel(texto, () =>
    falha({ erro: 'nivel inválido', valores_aceitos: ['N1', 'N2', 'N3', 'N4', 'N5'] }),
  );
}

/** `:id` de /api/reunioes/:id/resumo. */
export function validarIdDeReuniao(texto: string | null | undefined): Resultado<IdDeParametro> {
  return validarIdObrigatorio(texto, 'ID de reunião inválido');
}

/** `:plantaId` de /api/dashboard/:plantaId. */
export function validarIdDePlanta(texto: string | null | undefined): Resultado<IdDeParametro> {
  return validarIdObrigatorio(texto, 'ID de planta inválido');
}

/**
 * `dias` do dashboard (D6): inteiro de 1 a 30; qualquer outra coisa vira 10, sem erro
 * (MotorIndicadoresLegado.cs:136). O `int.TryParse` do legado aceita espaços e sinal, mas não "5.0".
 */
export function interpretarDias(texto: string | null | undefined): number {
  const padrao = 10;
  const limpo = texto?.trim() ?? '';
  if (!INTEIRO_COM_SINAL.test(limpo)) return padrao;
  const dias = Number(limpo);
  return Number.isSafeInteger(dias) && dias >= 1 && dias <= 30 ? dias : padrao;
}

/** `status` de /api/piaps (ProcessadorOcorrenciasRotina.cs ~195). */
export function validarStatusDePiap(texto: string | null | undefined): Resultado<string | null> {
  if (vazio(texto)) return sucesso(null);
  const status = texto!.trim().toUpperCase();
  return STATUS.test(status) ? sucesso(status) : falha({ erro: 'Filtro de status inválido' });
}

/** `top3` de /api/piaps: valor desconhecido é ignorado (null), como no legado (:209). */
export function interpretarTop3(texto: string | null | undefined): boolean | null {
  switch (texto?.trim().toLowerCase()) {
    case 'true':
    case '1':
    case 'sim':
      return true;
    case 'false':
    case '0':
    case 'nao':
      return false;
    default:
      return null;
  }
}

/** `nivelOrigem` / `nivelDestino` de /api/escalonamentos (ProcessadorOcorrenciasRotina.cs:411). */
export function validarNivelDeEscalonamento(
  campo: 'nivelOrigem' | 'nivelDestino',
  texto: string | null | undefined,
): Resultado<Nivel | null> {
  return validarNivel(texto, () => falha({ erro: `${campo} inválido` }));
}
