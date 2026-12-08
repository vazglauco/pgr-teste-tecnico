import type { PiapListado, RespostaPiaps } from '@cr-digital/contratos';
import { diagnosticoDaRequisicao } from '../../infra/contexto/contexto-requisicao.js';
import type { LinhaDePiap } from './piaps.consulta.js';

function montarItem(linha: LinhaDePiap): PiapListado {
  return {
    id: linha.id,
    planta_id: linha.planta_id ?? 0,
    reuniao_id: linha.reuniao_id ?? 0,
    criado_por: linha.autor_existe
      ? { id: linha.criado_por ?? 0, nome: linha.autor_nome, cargo: linha.autor_cargo }
      : null,
    problema: linha.problema ?? '',
    impacto: linha.impacto ?? '',
    acao_imediata: linha.acao_imediata ?? '',
    top3: linha.top3 ?? false,
    go_and_see: linha.go_and_see ?? false,
    suporte_solicitado: linha.suporte_solicitado ?? false,
    status: linha.status ?? '',
    criado_em: linha.criado_em ?? '',
    escalonamentos: linha.escalonamentos.map((e) => ({
      id: e.id,
      nivel_origem: e.nivel_origem ?? 'N1',
      nivel_destino: e.nivel_destino ?? 'N2',
      campo_escalonado_id: e.campo_escalonado_id,
      motivo: e.motivo ?? '',
      criado_em: e.criado_em ?? '',
    })),
    comentarios: linha.comentarios.map((c) => ({
      id: c.id,
      autor: c.autor ?? 'N/A',
      texto: c.texto,
      criado_em: c.criado_em ?? '',
    })),
  };
}

export function montarListaDePiaps(linhas: readonly LinhaDePiap[]): RespostaPiaps {
  const itens = linhas.map(montarItem);
  return { total: itens.length, ...diagnosticoDaRequisicao(), itens };
}
