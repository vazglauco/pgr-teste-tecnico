import { type Kysely, sql } from 'kysely';

/**
 * Índices das buscas das 5 rotas de consulta (D15).
 *
 * O banco legado só tem as chaves primárias. Toda busca "dos problemas da reunião X"
 * ou "dos comentários do problema Y" lê a tabela inteira. Os índices abaixo cobrem
 * cada filtro usado pelas consultas novas, sem alterar nenhuma coluna ou tabela.
 *
 * As tabelas reuniao_usuario e reuniao_pilar não precisam de índice novo: a chave
 * primária delas já começa por reuniao_id.
 */
const INDICES: ReadonlyArray<{ nome: string; tabela: string; colunas: string }> = [
  // Filtros da lista de reuniões (planta e nível juntos) com a ordem por id já pronta
  { nome: 'ix_reuniao_planta_nivel', tabela: 'reuniao', colunas: 'planta_id, nivel, id' },
  // Totais e listas por reunião (lista de reuniões e resumo)
  { nome: 'ix_piap_reuniao', tabela: 'piap', colunas: 'reuniao_id' },
  { nome: 'ix_plano_acao_reuniao', tabela: 'plano_acao', colunas: 'reuniao_id' },
  { nome: 'ix_indicador_valor_reuniao', tabela: 'indicador_valor', colunas: 'reuniao_id' },
  // Comentários de uma reunião, de um plano ou de um problema (os 5 mais recentes saem já ordenados)
  {
    nome: 'ix_comentario_entidade',
    tabela: 'comentario',
    colunas: 'entidade_tipo, entidade_id, criado_em DESC, id DESC',
  },
  // Escalonamentos de um problema
  { nome: 'ix_escalonamento_piap', tabela: 'escalonamento', colunas: 'piap_id, id' },
  // Painel: fotos mais recentes da planta
  {
    nome: 'ix_dashboard_snapshot_planta_periodo',
    tabela: 'dashboard_snapshot',
    colunas: 'planta_id, periodo DESC, id DESC',
  },
  // Painel: medição mais recente de cada indicador no dia (DISTINCT ON sem ordenar)
  {
    nome: 'ix_indicador_valor_planta_periodo',
    tabela: 'indicador_valor',
    colunas: 'planta_id, periodo, indicador_id, id DESC',
  },
  // Painel: metas do dia
  {
    nome: 'ix_meta_indicador_planta_periodo',
    tabela: 'meta_indicador',
    colunas: 'planta_id, periodo, indicador_id',
  },
];

export async function up(banco: Kysely<unknown>): Promise<void> {
  for (const { nome, tabela, colunas } of INDICES) {
    await sql.raw(`create index if not exists ${nome} on ${tabela} (${colunas})`).execute(banco);
  }
}

export async function down(banco: Kysely<unknown>): Promise<void> {
  for (const { nome } of [...INDICES].reverse()) {
    await sql.raw(`drop index if exists ${nome}`).execute(banco);
  }
}
