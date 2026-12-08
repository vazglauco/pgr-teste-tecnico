#!/bin/sh
# Carga inicial do banco da solução. Roda dentro do container "carga" (postgres:16-alpine);
# a conexão vem das variáveis PG* do compose. Mesmas tabelas, colunas e opções do
# scripts/carga.sh do enunciado. Idempotente e atômica: se já houver reuniões, não recarrega;
# a carga é uma única transação.
set -eu
export PGOPTIONS='-c client_min_messages=warning'
psql() { command psql -v ON_ERROR_STOP=1 -X -q "$@"; }

psql -f /sql/schema.sql

existentes=$(psql -tA -c 'select count(*) from reuniao')
if [ "$existentes" -gt 0 ]; then
  echo "Carga ignorada: o banco já tem $existentes reuniões."
  exit 0
fi

echo "Carregando sql/dados/ ..."
# TRUNCATE e todos os COPY numa única transação (psql -1): se a carga for interrompida ou
# falhar no meio, nada fica gravado e a próxima subida carrega tudo de novo. O teste acima
# ("já tem reuniões") só vê dados de uma carga completa. O ANALYZE vem depois, fora dela.
{
  echo 'TRUNCATE TABLE comentario,escalonamento,piap,plano_acao,dashboard_snapshot,meta_indicador,indicador_valor,reuniao_pilar,reuniao_usuario,reuniao,pilar,indicador,pessoa,planta RESTART IDENTITY CASCADE;'
  for spec in \
    'planta:id,nome,codigo,ativa' \
    'pessoa:id,nome,email,cargo,planta_id' \
    'pilar:id,descricao,ordem' \
    'indicador:id,nome,unidade,meta,limite_verde,limite_amarelo' \
    'reuniao:id,planta_id,nivel,data_reuniao,dia_semana,inicio,fim,status,campo_timer_segundos,resumo_texto' \
    'reuniao_usuario:reuniao_id,pessoa_id,presente,papel' \
    'reuniao_pilar:reuniao_id,pilar_id,timer_segundos,observacao' \
    'indicador_valor:id,planta_id,reuniao_id,indicador_id,periodo,real,acumulado,override_valor,origem,payload' \
    'meta_indicador:id,planta_id,indicador_id,periodo,valor,tipo_periodo' \
    'dashboard_snapshot:id,planta_id,periodo,delay,speed_loss,waste,oee,kpi_json,recalculado' \
    'plano_acao:id,reuniao_id,planta_id,dono_id,descricao,prazo,status,semaforo,concluido' \
    'piap:id,planta_id,reuniao_id,criado_por,problema,impacto,acao_imediata,top3,go_and_see,suporte_solicitado,status,criado_em' \
    'escalonamento:id,piap_id,nivel_origem,nivel_destino,campo_escalonado_id,motivo,criado_em' \
    'comentario:id,entidade_tipo,entidade_id,pessoa_id,texto,criado_em'
  do
    tabela=${spec%%:*}
    colunas=${spec#*:}
    # printf, e não echo: o echo do ash interpretaria o "\c" de "\copy" como escape.
    printf '%s\n' "\\copy $tabela($colunas) FROM '/sql/dados/$tabela.csv' WITH (FORMAT csv, HEADER true, NULL '')"
  done
} | psql -1 -f -

psql -c 'ANALYZE'
echo "Carga concluída: $(psql -tA -c 'select count(*) from reuniao') reuniões."
