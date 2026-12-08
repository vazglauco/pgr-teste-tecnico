import type { ReuniaoListada, RespostaReunioes } from '@cr-digital/contratos';
import { planoEstaEmAberto } from '../../dominio/plano-de-acao.js';
import { diagnosticoDaRequisicao } from '../../infra/contexto/contexto-requisicao.js';
import type { LinhaDeReuniao } from './reunioes.consulta.js';

/** Nome como o legado mostra: "Nome (CÓDIGO)"; sem planta cadastrada, "Unidade #id". */
function nomeDaPlanta(linha: LinhaDeReuniao): string {
  if (linha.planta_nome === null && linha.planta_codigo === null) return `Unidade #${linha.planta_id}`;
  return `${linha.planta_nome ?? 'Planta'} (${linha.planta_codigo ?? 'N/A'})`;
}

function montarItem(linha: LinhaDeReuniao): ReuniaoListada {
  return {
    id: linha.id,
    planta_id: linha.planta_id ?? 0,
    planta_nome: nomeDaPlanta(linha),
    nivel: (linha.nivel ?? 'N1') as ReuniaoListada['nivel'],
    data_reuniao: linha.data_reuniao ?? '',
    dia_semana: linha.dia_semana ?? '',
    inicio: linha.inicio ?? '',
    fim: linha.fim ?? '',
    status: linha.status ?? 'ABERTA',
    campo_timer_segundos: linha.campo_timer_segundos ?? 0,
    resumo_texto: linha.resumo_texto ?? '',
    total_participantes: linha.total_participantes,
    total_presentes: linha.total_presentes,
    total_piaps: linha.total_piaps,
    total_planos_abertos: linha.planos.filter((plano) =>
      planoEstaEmAberto({ concluido: plano.concluido ?? false, status: plano.status }),
    ).length,
  };
}

export function montarListaDeReunioes(linhas: readonly LinhaDeReuniao[]): RespostaReunioes {
  const itens = linhas.map(montarItem);
  // A ordem das chaves é a do contrato: total, tempo_ms, consultas_sql, itens
  return { total: itens.length, ...diagnosticoDaRequisicao(), itens };
}
