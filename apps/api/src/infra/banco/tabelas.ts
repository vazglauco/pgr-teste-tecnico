/**
 * Tipos das tabelas do banco, escritos a partir de sql/schema.sql.
 * O schema é legado e não é alterado pela aplicação (só ganha índices).
 *
 * Convenções de conversão (ver tipos-postgres.ts):
 * - BIGINT/BIGSERIAL chegam como number (ids desta base cabem com folga);
 * - DATE chega como texto "yyyy-MM-dd" e TIMESTAMP como "yyyy-MM-dd HH:mm:ss",
 *   sem conversão de fuso, exatamente o formato do contrato;
 * - FLOAT chega como number e JSONB como objeto.
 */

export interface TabelaPlanta {
  id: number;
  nome: string;
  codigo: string;
  ativa: boolean | null;
}

export interface TabelaPessoa {
  id: number;
  nome: string;
  email: string | null;
  cargo: string | null;
  planta_id: number | null;
}

export interface TabelaPilar {
  id: number;
  descricao: string;
  ordem: number;
}

export interface TabelaReuniao {
  id: number;
  planta_id: number | null;
  nivel: string;
  data_reuniao: string;
  dia_semana: string | null;
  inicio: string | null;
  fim: string | null;
  status: string | null;
  campo_timer_segundos: number | null;
  resumo_texto: string | null;
  calculado_at: string | null;
}

export interface TabelaReuniaoUsuario {
  reuniao_id: number;
  pessoa_id: number;
  presente: boolean | null;
  papel: string | null;
}

export interface TabelaReuniaoPilar {
  reuniao_id: number;
  pilar_id: number;
  timer_segundos: number | null;
  observacao: string | null;
}

export interface TabelaIndicador {
  id: number;
  nome: string;
  unidade: string | null;
  meta: number | null;
  limite_verde: number | null;
  limite_amarelo: number | null;
  ativo: boolean | null;
}

export interface TabelaIndicadorValor {
  id: number;
  planta_id: number | null;
  reuniao_id: number | null;
  indicador_id: number | null;
  periodo: string | null;
  real: number | null;
  acumulado: number | null;
  /** Número guardado como texto; pode usar vírgula decimal. */
  override_valor: string | null;
  origem: string | null;
  payload: unknown;
}

export interface TabelaMetaIndicador {
  id: number;
  planta_id: number | null;
  indicador_id: number | null;
  periodo: string | null;
  /** Número guardado como texto; pode usar vírgula decimal. */
  valor: string | null;
  tipo_periodo: string | null;
}

export interface TabelaPlanoAcao {
  id: number;
  reuniao_id: number | null;
  planta_id: number | null;
  dono_id: number | null;
  descricao: string | null;
  prazo: string | null;
  status: string | null;
  semaforo: string | null;
  concluido: boolean | null;
}

export interface TabelaPiap {
  id: number;
  planta_id: number | null;
  reuniao_id: number | null;
  criado_por: number | null;
  problema: string | null;
  impacto: string | null;
  acao_imediata: string | null;
  top3: boolean | null;
  go_and_see: boolean | null;
  suporte_solicitado: boolean | null;
  status: string | null;
  criado_em: string | null;
}

export interface TabelaEscalonamento {
  id: number;
  piap_id: number | null;
  nivel_origem: string | null;
  nivel_destino: string | null;
  /** Escalonamento anterior na cadeia de subida (mesma tabela). */
  campo_escalonado_id: number | null;
  motivo: string | null;
  criado_em: string | null;
}

export interface TabelaComentario {
  id: number;
  /** REUNIAO, PIAP ou PLANO; não há chave estrangeira. */
  entidade_tipo: string | null;
  entidade_id: number | null;
  pessoa_id: number | null;
  texto: string | null;
  criado_em: string | null;
}

export interface TabelaDashboardSnapshot {
  id: number;
  planta_id: number | null;
  periodo: string | null;
  delay: number | null;
  speed_loss: number | null;
  waste: number | null;
  oee: number | null;
  kpi_json: unknown;
  recalculado: boolean | null;
}

export interface BancoCrDigital {
  planta: TabelaPlanta;
  pessoa: TabelaPessoa;
  pilar: TabelaPilar;
  reuniao: TabelaReuniao;
  reuniao_usuario: TabelaReuniaoUsuario;
  reuniao_pilar: TabelaReuniaoPilar;
  indicador: TabelaIndicador;
  indicador_valor: TabelaIndicadorValor;
  meta_indicador: TabelaMetaIndicador;
  plano_acao: TabelaPlanoAcao;
  piap: TabelaPiap;
  escalonamento: TabelaEscalonamento;
  comentario: TabelaComentario;
  dashboard_snapshot: TabelaDashboardSnapshot;
}
