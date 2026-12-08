import type { RespostaErro } from '@cr-digital/contratos';

/** Erro de uma chamada à API: guarda o status e o corpo `{erro, ...}` do servidor. */
export class ErroDaApi extends Error {
  readonly status: number;
  readonly corpo: RespostaErro | null;

  constructor(status: number, mensagem: string, corpo: RespostaErro | null = null) {
    super(mensagem);
    this.name = 'ErroDaApi';
    this.status = status;
    this.corpo = corpo;
  }

  get idRequisicao(): string | undefined {
    return this.corpo?.id_requisicao;
  }
}

export type ParametrosDeBusca = Record<string, string | number | boolean | null | undefined>;

/** Monta `caminho?a=1&b=2`, ignorando parâmetros vazios. */
export function montarUrl(caminho: string, parametros: ParametrosDeBusca = {}): string {
  const busca = new URLSearchParams();
  for (const [chave, valor] of Object.entries(parametros)) {
    if (valor === null || valor === undefined || valor === '') continue;
    busca.set(chave, String(valor));
  }
  const texto = busca.toString();
  return texto ? `${caminho}?${texto}` : caminho;
}

async function lerCorpoJson(resposta: Response): Promise<unknown> {
  try {
    return await resposta.json();
  } catch {
    return null;
  }
}

function pareceRespostaErro(corpo: unknown): corpo is RespostaErro {
  return (
    typeof corpo === 'object' && corpo !== null && typeof (corpo as { erro?: unknown }).erro === 'string'
  );
}

/** GET tipado. Caminhos são relativos (`/api/...`, `/health`); o proxy ou o servidor web encaminha. */
export async function buscar<T>(
  caminho: string,
  parametros?: ParametrosDeBusca,
  sinal?: AbortSignal,
): Promise<T> {
  let resposta: Response;
  try {
    resposta = await fetch(montarUrl(caminho, parametros), {
      headers: { Accept: 'application/json' },
      signal: sinal,
    });
  } catch (causa) {
    if (causa instanceof DOMException && causa.name === 'AbortError') throw causa;
    throw new ErroDaApi(0, 'Não foi possível conectar à API. Verifique se ela está no ar.');
  }

  const corpo = await lerCorpoJson(resposta);
  if (!resposta.ok) {
    if (pareceRespostaErro(corpo)) throw new ErroDaApi(resposta.status, corpo.erro, corpo);
    throw new ErroDaApi(resposta.status, `A API respondeu com erro ${resposta.status}.`);
  }
  if (corpo === null) throw new ErroDaApi(resposta.status, 'A API devolveu uma resposta que não é JSON.');
  return corpo as T;
}
