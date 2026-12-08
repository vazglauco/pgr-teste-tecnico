/**
 * Contrato da API do CR Digital.
 *
 * Tipos escritos a partir das respostas reais do legado
 * (docs/auditoria/baseline/respostas) e do Anexo A da auditoria.
 * A regra é a decisão D1: o formato não muda.
 *
 * Convenções do contrato:
 * - nomes de campos em snake_case;
 * - datas como texto "yyyy-MM-dd";
 * - data-hora como texto "yyyy-MM-dd HH:mm:ss", sem fuso.
 */

/** Data no formato "yyyy-MM-dd". */
export type Data = string;
/** Data-hora no formato "yyyy-MM-dd HH:mm:ss", sem fuso. */
export type DataHora = string;

export type Nivel = 'N1' | 'N2' | 'N3' | 'N4' | 'N5';
export type Semaforo = 'VERDE' | 'AMARELO' | 'VERMELHO';

/** Campos de diagnóstico presentes nas listagens, no resumo e no painel. */
export interface Diagnostico {
  /** Tempo de processamento da requisição, em milissegundos. */
  tempo_ms: number;
  /** Quantidade de consultas feitas ao banco para montar a resposta. */
  consultas_sql: number;
}

export interface ListaPaginada<T> extends Diagnostico {
  /** Quantidade de itens desta resposta (não é o total do banco). */
  total: number;
  itens: T[];
}

// ---------------------------------------------------------------------------
// GET /health
// ---------------------------------------------------------------------------

export interface SaudeOk {
  status: 'ok';
  servico: string;
  banco: 'postgres';
  /** Instante ISO-8601 (UTC) da última requisição recebida, ou null se nenhuma. */
  ultimaRequisicaoEm: string | null;
  /** Consultas ao banco feitas desde que o serviço subiu. */
  consultasAcumuladas: number;
}

export interface SaudeErro {
  status: 'erro';
  servico: string;
  banco: 'offline';
  detalhe: string;
}

// ---------------------------------------------------------------------------
// GET /api/reunioes
// ---------------------------------------------------------------------------

export interface ReuniaoListada {
  id: number;
  planta_id: number;
  /** "Nome da planta (CÓDIGO)". */
  planta_nome: string | null;
  nivel: Nivel;
  data_reuniao: Data;
  dia_semana: string;
  inicio: DataHora;
  fim: DataHora;
  status: string;
  campo_timer_segundos: number;
  resumo_texto: string;
  total_participantes: number;
  total_presentes: number;
  total_piaps: number;
  /** Planos não concluídos e com status diferente de CONCLUIDO e CANCELADO. */
  total_planos_abertos: number;
}

export type RespostaReunioes = ListaPaginada<ReuniaoListada>;

// ---------------------------------------------------------------------------
// GET /api/reunioes/:id/resumo
// ---------------------------------------------------------------------------

export interface PlantaResumida {
  nome: string | null;
  codigo: string | null;
}

export interface ReuniaoDetalhada {
  id: number;
  planta_id: number;
  planta: PlantaResumida | null;
  nivel: Nivel;
  data_reuniao: Data;
  dia_semana: string;
  inicio: DataHora;
  fim: DataHora;
  status: string;
  campo_timer_segundos: number;
  resumo_texto: string;
}

export interface Participante {
  pessoa_id: number;
  nome: string;
  email: string | null;
  cargo: string | null;
  presente: boolean;
  papel: string;
}

export interface PilarCronometrado {
  pilar_id: number;
  descricao: string;
  ordem: number;
  timer_segundos: number;
  observacao: string;
}

export interface IndicadorDaReuniao {
  id: number;
  indicador_id: number;
  nome: string;
  unidade: string;
  periodo: Data;
  real: number;
  acumulado: number;
  override_valor: number | null;
  valor_efetivo: number;
  origem: string;
  semaforo: Semaforo;
}

export interface PessoaResumida {
  id: number;
  nome: string | null;
  cargo: string | null;
}

export interface ComentarioDePlano {
  texto: string | null;
  criado_em: DataHora;
}

export interface PlanoDeAcao {
  id: number;
  dono: PessoaResumida | null;
  descricao: string;
  prazo: Data;
  status: string;
  semaforo: string;
  concluido: boolean;
  comentarios: ComentarioDePlano[];
}

export interface EscalonamentoDoPiap {
  id: number;
  nivel_origem: string;
  nivel_destino: string;
  campo_escalonado_id: number | null;
  motivo: string;
}

export interface PiapDaReuniao {
  id: number;
  criado_por_id: number;
  problema: string | null;
  impacto: string | null;
  acao_imediata: string | null;
  top3: boolean;
  go_and_see: boolean;
  suporte_solicitado: boolean;
  status: string | null;
  criado_em: DataHora;
  escalonamentos: EscalonamentoDoPiap[];
}

export interface Comentario {
  id: number;
  autor: string;
  texto: string | null;
  criado_em: DataHora;
}

export interface RespostaResumoReuniao extends Diagnostico {
  reuniao: ReuniaoDetalhada;
  tempo_total_pilares_segundos: number;
  participantes: Participante[];
  pilares: PilarCronometrado[];
  indicadores: IndicadorDaReuniao[];
  planos_acao: PlanoDeAcao[];
  piaps: PiapDaReuniao[];
  comentarios: Comentario[];
}

// ---------------------------------------------------------------------------
// GET /api/dashboard/:plantaId
// ---------------------------------------------------------------------------

export interface KpiDoSnapshot {
  medicao_id: number;
  indicador_id: number;
  nome: string;
  unidade: string;
  real: number;
  acumulado: number;
  override_valor: number | null;
  valor_efetivo: number;
  meta: number;
  tipo_periodo: string;
  origem: string;
  semaforo: Semaforo;
}

export interface Snapshot {
  id: number;
  planta_id: number;
  periodo: Data;
  delay: number;
  speed_loss: number;
  waste: number;
  oee: number;
  tendencia: string;
  recalculado: boolean;
  /** Decisão D4: no máximo uma medição por indicador. */
  kpis: KpiDoSnapshot[];
}

export interface RespostaDashboard extends Diagnostico {
  planta: { id: number; nome: string; codigo: string };
  snapshots: Snapshot[];
}

// ---------------------------------------------------------------------------
// GET /api/piaps
// ---------------------------------------------------------------------------

export interface EscalonamentoComData extends EscalonamentoDoPiap {
  criado_em: DataHora;
}

export interface PiapListado {
  id: number;
  planta_id: number;
  reuniao_id: number;
  criado_por: PessoaResumida | null;
  problema: string;
  impacto: string;
  acao_imediata: string;
  top3: boolean;
  go_and_see: boolean;
  suporte_solicitado: boolean;
  status: string;
  criado_em: DataHora;
  escalonamentos: EscalonamentoComData[];
  /** Os 5 comentários mais recentes. */
  comentarios: Comentario[];
}

export type RespostaPiaps = ListaPaginada<PiapListado>;

// ---------------------------------------------------------------------------
// GET /api/escalonamentos
// ---------------------------------------------------------------------------

export interface EscalonamentoListado {
  id: number;
  piap_id: number;
  nivel_origem: string;
  nivel_destino: string;
  campo_escalonado_id: number | null;
  escalonamento_anterior: { id: number; nivel_origem: string | null; nivel_destino: string | null } | null;
  motivo: string;
  criado_em: DataHora;
  piap_resumo: { problema: string | null; status: string | null; planta_id: number } | null;
}

export type RespostaEscalonamentos = ListaPaginada<EscalonamentoListado>;

// ---------------------------------------------------------------------------
// Erros
// ---------------------------------------------------------------------------

/** Corpo de todas as respostas de erro. Campos extras variam conforme o caso. */
export interface RespostaErro {
  erro: string;
  /** 404 de rota inexistente. */
  caminho?: string;
  /** 405 de método não permitido. */
  metodo_recebido?: string;
  /** 400 de parâmetro inválido. */
  valor_recebido?: string;
  /** 400 de nível inválido. */
  valores_aceitos?: string[];
  /** 500: identificador da requisição, para localizar o erro no log (D13). */
  id_requisicao?: string;
}
