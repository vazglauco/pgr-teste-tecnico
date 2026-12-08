import type {
  IndicadorDaReuniao,
  Participante,
  PiapDaReuniao,
  PilarCronometrado,
  PlanoDeAcao,
  RespostaResumoReuniao,
  Semaforo,
} from '@cr-digital/contratos';
import { converterNumeroEmTexto, valorEfetivo } from '../../dominio/numero.js';
import { calcularSemaforo } from '../../dominio/semaforo.js';
import { diagnosticoDaRequisicao } from '../../infra/contexto/contexto-requisicao.js';
import type { LinhaDeResumo } from './resumo.consulta.js';

type LinhaDeIndicador = LinhaDeResumo['indicadores'][number];

/**
 * Semáforo único (D2): o resumo e o painel usam `calcularSemaforo`.
 * Sem definição do indicador não há limites para comparar; o legado devolvia VERDE.
 */
function semaforoDoIndicador(linha: LinhaDeIndicador, valor: number): Semaforo {
  if (!linha.indicador_existe) return 'VERDE';
  return calcularSemaforo(valor, linha.limite_verde ?? 0, linha.limite_amarelo ?? 0);
}

function montarIndicador(linha: LinhaDeIndicador): IndicadorDaReuniao {
  const valor = valorEfetivo(linha.real, linha.override_valor);
  return {
    id: linha.id,
    indicador_id: linha.indicador_id ?? 0,
    nome: linha.nome ?? 'KPI',
    unidade: linha.unidade ?? '%',
    periodo: linha.periodo ?? '',
    real: linha.real ?? 0,
    acumulado: linha.acumulado ?? 0,
    override_valor: converterNumeroEmTexto(linha.override_valor),
    valor_efetivo: valor,
    origem: linha.origem ?? 'SISTEMA',
    semaforo: semaforoDoIndicador(linha, valor),
  };
}

function montarParticipante(linha: LinhaDeResumo['participantes'][number]): Participante {
  return {
    pessoa_id: linha.pessoa_id,
    nome: linha.nome ?? 'Desconhecido',
    email: linha.email,
    cargo: linha.cargo,
    presente: linha.presente ?? false,
    papel: linha.papel ?? 'PARTICIPANTE',
  };
}

function montarPilar(linha: LinhaDeResumo['pilares'][number]): PilarCronometrado {
  return {
    pilar_id: linha.pilar_id,
    descricao: linha.descricao ?? 'Pilar',
    ordem: linha.ordem ?? 0,
    timer_segundos: linha.timer_segundos ?? 0,
    observacao: linha.observacao ?? '',
  };
}

function montarPlano(linha: LinhaDeResumo['planos'][number]): PlanoDeAcao {
  return {
    id: linha.id,
    dono: linha.dono_existe
      ? { id: linha.dono_id ?? 0, nome: linha.dono_nome, cargo: linha.dono_cargo }
      : null,
    descricao: linha.descricao ?? '',
    prazo: linha.prazo ?? '',
    status: linha.status ?? '',
    semaforo: linha.semaforo ?? '',
    concluido: linha.concluido ?? false,
    comentarios: linha.comentarios.map((c) => ({ texto: c.texto, criado_em: c.criado_em ?? '' })),
  };
}

function montarPiap(linha: LinhaDeResumo['piaps'][number]): PiapDaReuniao {
  return {
    id: linha.id,
    criado_por_id: linha.criado_por ?? 0,
    problema: linha.problema,
    impacto: linha.impacto,
    acao_imediata: linha.acao_imediata,
    top3: linha.top3 ?? false,
    go_and_see: linha.go_and_see ?? false,
    suporte_solicitado: linha.suporte_solicitado ?? false,
    status: linha.status,
    criado_em: linha.criado_em ?? '',
    escalonamentos: linha.escalonamentos.map((e) => ({
      id: e.id,
      nivel_origem: e.nivel_origem ?? '',
      nivel_destino: e.nivel_destino ?? '',
      campo_escalonado_id: e.campo_escalonado_id,
      motivo: e.motivo ?? '',
    })),
  };
}

/** Monta o resumo na ordem de chaves do contrato (D1). */
export function montarResumoDaReuniao(linha: LinhaDeResumo): RespostaResumoReuniao {
  const pilares = linha.pilares.map(montarPilar);
  return {
    ...diagnosticoDaRequisicao(),
    reuniao: {
      id: linha.id,
      planta_id: linha.planta_id ?? 0,
      planta: linha.planta_existe ? { nome: linha.planta_nome, codigo: linha.planta_codigo } : null,
      nivel: (linha.nivel ?? 'N1') as RespostaResumoReuniao['reuniao']['nivel'],
      data_reuniao: linha.data_reuniao ?? '',
      dia_semana: linha.dia_semana ?? '',
      inicio: linha.inicio ?? '',
      fim: linha.fim ?? '',
      status: linha.status ?? '',
      campo_timer_segundos: linha.campo_timer_segundos ?? 0,
      resumo_texto: linha.resumo_texto ?? '',
    },
    tempo_total_pilares_segundos: pilares.reduce((soma, pilar) => soma + pilar.timer_segundos, 0),
    participantes: linha.participantes.map(montarParticipante),
    pilares,
    indicadores: linha.indicadores.map(montarIndicador),
    planos_acao: linha.planos.map(montarPlano),
    piaps: linha.piaps.map(montarPiap),
    comentarios: linha.comentarios.map((c) => ({
      id: c.id,
      autor: c.autor ?? 'N/A',
      texto: c.texto,
      criado_em: c.criado_em ?? '',
    })),
  };
}
