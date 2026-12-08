import type { EscalonamentoListado, RespostaEscalonamentos } from '@cr-digital/contratos';
import { diagnosticoDaRequisicao } from '../../infra/contexto/contexto-requisicao.js';
import type { LinhaDeEscalonamento } from './escalonamentos.consulta.js';

function montarItem(linha: LinhaDeEscalonamento): EscalonamentoListado {
  return {
    id: linha.id,
    piap_id: linha.piap_id ?? 0,
    nivel_origem: linha.nivel_origem ?? '',
    nivel_destino: linha.nivel_destino ?? '',
    campo_escalonado_id: linha.campo_escalonado_id,
    escalonamento_anterior:
      linha.anterior_id === null
        ? null
        : {
            id: linha.anterior_id,
            nivel_origem: linha.anterior_nivel_origem,
            nivel_destino: linha.anterior_nivel_destino,
          },
    motivo: linha.motivo ?? '',
    criado_em: linha.criado_em ?? '',
    piap_resumo: linha.piap_existe
      ? { problema: linha.piap_problema, status: linha.piap_status, planta_id: linha.piap_planta_id ?? 0 }
      : null,
  };
}

export function montarListaDeEscalonamentos(linhas: readonly LinhaDeEscalonamento[]): RespostaEscalonamentos {
  const itens = linhas.map(montarItem);
  return { total: itens.length, ...diagnosticoDaRequisicao(), itens };
}
