# Medições complementares do legado (08/12/2026)

Ambiente: Windows 11 + Docker Desktop (WSL2), Postgres 16 do `docker-compose.yml`, massa padrão (seed 20261130), legado em Debug na porta 3300.

## Tempo gasto no banco × tempo total

Medido com `log_min_duration_statement = 0` temporariamente ligado no Postgres (desligado depois). Cada consulta gera 3 linhas de log (parse, bind, execute); a soma das durações é o tempo de trabalho real do banco.

| Rota | Tempo total (HTTP) | Tempo de SQL no banco | Parcela do SQL |
|---|---|---|---|
| `/api/reunioes` | 1.182 ms | 160 ms | 14% |
| `/api/reunioes/1/resumo` | 562 ms | 125 ms | 22% |
| `/api/dashboard/1` | 1.759 ms | 359 ms | 20% |
| `/api/piaps` | 917 ms | 202 ms | 22% |
| `/api/escalonamentos` | 375 ms | 56 ms | 15% |

Uma conexão isolada (`/health`: abrir conexão + `SELECT 1`) custa ~16 ms. No log, entre "connection received" e "connection authenticated" passam ~6 ms só de autenticação SCRAM-SHA-256.

## Concorrência: 150 requisições simultâneas em `/api/reunioes`

```json
{"simultaneas":150,"ok":150,"erros":0,"total_ms":47039,"mediana_ms":25234,"max_ms":46916}
```

## Planos de execução (EXPLAIN ANALYZE)

```
SELECT id, top3, status FROM piap WHERE reuniao_id = 1
Seq Scan on piap  rows=0  Rows Removed by Filter: 8000  Execution Time: 1.246 ms

SELECT ... FROM indicador_valor WHERE planta_id = 1 AND periodo = '2026-12-31' LIMIT 8
Seq Scan on indicador_valor  rows=8  Rows Removed by Filter: 29002  Execution Time: 3.189 ms

SELECT ... FROM comentario WHERE entidade_tipo = 'PIAP' AND entidade_id = 1 ORDER BY criado_em DESC LIMIT 5
Seq Scan on comentario  rows=2  Rows Removed by Filter: 24998  Execution Time: 2.652 ms
```

Índices existentes: somente as chaves primárias e `planta_codigo_key`.

## Exemplo do semáforo divergente

Medição 1540 (OEE 80,25%, reunião 1540, planta 1, dia 30/12/2026):
- `/api/reunioes/1540/resumo` → `"semaforo":"VERDE"` (ver `respostas/exemplo-oee-resumo-1540.json`)
- `/api/dashboard/1` → `"semaforo":"AMARELO"`, repetida em 4 snapshots (ver `respostas/exemplo-oee-dashboard-1.json`)
