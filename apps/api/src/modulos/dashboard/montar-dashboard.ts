import type { KpiDoSnapshot, RespostaDashboard, Snapshot } from '@cr-digital/contratos';
import { kpisDoSnapshot } from '../../dominio/kpis-do-snapshot.js';
import { escolherMeta } from '../../dominio/meta.js';
import { converterNumeroEmTexto, valorEfetivo } from '../../dominio/numero.js';
import { calcularSemaforo } from '../../dominio/semaforo.js';
import { tendenciaDoSnapshot } from '../../dominio/tendencia.js';
import { diagnosticoDaRequisicao } from '../../infra/contexto/contexto-requisicao.js';
import type { LinhaDePlanta, LinhaDeSnapshot, MedicaoDoDia } from './dashboard.consulta.js';

function montarKpi(medicao: MedicaoDoDia, metasDoDia: LinhaDeSnapshot['metas']): KpiDoSnapshot {
  const valor = valorEfetivo(medicao.real, medicao.override_valor);
  const meta = escolherMeta(
    metasDoDia.filter((m) => m.indicador_id === medicao.indicador_id),
    medicao.meta ?? 0,
  );
  return {
    medicao_id: medicao.id,
    indicador_id: medicao.indicador_id,
    nome: medicao.nome ?? 'Desconhecido',
    unidade: medicao.unidade ?? '%',
    real: medicao.real ?? 0,
    acumulado: medicao.acumulado ?? 0,
    override_valor: converterNumeroEmTexto(medicao.override_valor),
    valor_efetivo: valor,
    meta: meta.meta,
    tipo_periodo: meta.tipo_periodo,
    origem: medicao.origem ?? 'SISTEMA',
    semaforo: calcularSemaforo(valor, medicao.limite_verde ?? 0, medicao.limite_amarelo ?? 0),
  };
}

function montarSnapshot(linha: LinhaDeSnapshot): Snapshot {
  return {
    id: linha.id,
    planta_id: linha.planta_id ?? 0,
    periodo: linha.periodo ?? '',
    delay: linha.delay ?? 0,
    speed_loss: linha.speed_loss ?? 0,
    waste: linha.waste ?? 0,
    oee: linha.oee ?? 0,
    tendencia: tendenciaDoSnapshot(linha.kpi_json),
    recalculado: linha.recalculado ?? false,
    // O banco já entrega a mais recente de cada indicador; `kpisDoSnapshot` é a regra do D4
    // (uma por indicador, ordem do indicador) e garante o resultado mesmo se a consulta mudar.
    kpis: kpisDoSnapshot(linha.medicoes).map((medicao) => montarKpi(medicao, linha.metas)),
  };
}

export function montarDashboard(
  planta: LinhaDePlanta,
  snapshots: readonly LinhaDeSnapshot[],
): RespostaDashboard {
  return {
    planta: { id: planta.id, nome: planta.nome ?? 'Planta', codigo: planta.codigo ?? 'N/A' },
    ...diagnosticoDaRequisicao(),
    snapshots: snapshots.map(montarSnapshot),
  };
}
