# Desempenho: legado × API nova

Medição lado a lado, reproduzível com um comando, das mesmas rotas e das mesmas cargas simultâneas da auditoria do legado.

## Como reproduzir

Pré-requisitos: Node 24; Docker com o container `pgr-postgres` (banco `pgr_teste`, porta 55432, com a massa oficial); o legado em `http://localhost:3300` contra esse banco; `npm run build -w apps/api` feito.

```
npm run desempenho
```

O comando mede, nesta ordem, três cenários, e termina **sempre com os 9 índices aplicados**:

| Cenário | O que é | Como o script prepara |
|---|---|---|
| `legado-sem-indices` | Legado como foi entregue (só chaves primárias) | `drop index` dos 9 índices da migração 0001 e remoção do registro dela em `kysely_migration` (sem isso o `migrar` acharia que já rodou) |
| `legado-com-indices` | Mesmo legado, no banco com os índices | `npm run migrar -w apps/api` |
| `api-nova` | API nova (pool de 10 conexões, sem N+1) com os índices | sobe `apps/api/dist/main.js` em `PORT=3010`, mede e derruba pelo PID; se já houver uma API respondendo na URL, usa essa |

Separar os dois legados importa: os índices estão no mesmo banco que o legado usa, então medir só "legado agora" já daria a ele uma vantagem que ele não tinha. A diferença entre as duas colunas do legado é o ganho dos índices sozinhos; a diferença entre `legado-com-indices` e `api-nova` é o ganho de pool de conexões e fim do N+1.

Opções: `--cenario=legado-sem-indices|legado-com-indices|api-nova|todos`, `--legado=URL`, `--nova=URL`, `--repeticoes=20`, `--container=pgr-postgres`. Duração: cerca de 25 minutos (o legado leva ~75 s só na carga de 150 telas).

Para cada rota: 3 chamadas de aquecimento e 20 medidas (mediana e p95 do tempo visto pelo cliente; `consultas_sql` e `tempo_ms` vêm da resposta). Para cada carga simultânea: erros (status diferente de 200, falha de rede ou timeout de 120 s), tempo até a última resposta, p95 por requisição e vazão (respostas por segundo). Entre cargas, o script espera os sockets em `TIME_WAIT` do Windows baixarem (o legado abre uma conexão por consulta e uma carga de 150 telas deixa ~14.600 portas ocupadas; sem a espera, a carga seguinte falhava por falta de porta, e não por limite do legado). O resultado vai para `docs/desempenho/resultados/<data-hora>.json`, com CPU, núcleos, memória, `pool_max` e, por carga, os `TIME_WAIT` antes e depois.

## Resultado (execução de 2026-12-08, arquivo `resultados/2026-12-08T17-58-45-780Z.json`)

Máquina: Intel Core i7-8565U (8 núcleos lógicos), 15,9 GB de RAM, Windows 11, Node 24.19. Cliente, legado, API nova e Postgres (Docker) rodam **na mesma máquina**, então disputam CPU. Pool da API nova: 10 conexões (`PGR_DB_POOL_MAX`). Nenhum erro nem timeout em nenhum cenário.

### Sequencial (mediana / p95 em ms, consultas SQL)

| Rota | Legado original | Legado + índices | API nova |
|---|---|---|---|
| `/api/reunioes` | 853 / 912, 61 | 759 / 802, 61 | 15,7 / 17,1, 1 |
| `/api/reunioes?plantaId=1` | 854 / 939, 61 | 799 / 890, 61 | 16,0 / 20,7, 1 |
| `/api/reunioes?nivel=N5&turno=C` | 858 / 968, 61 | 795 / 855, 61 | 16,3 / 21,7, 1 |
| `/api/reunioes/1/resumo` | 391 / 452, 28 | 384 / 462, 28 | 15,7 / 24,0, 1 |
| `/api/reunioes/106/resumo` | 479 / 612, 33 | 435 / 481, 33 | 16,0 / 19,5, 1 |
| `/api/dashboard/1` | 1.369 / 1.467, 96 | 1.361 / 1.541, 96 | 16,4 / 22,8, 2 |
| `/api/dashboard/1?dias=30` | 3.975 / 4.205, 272 | 3.703 / 4.038, 272 | 15,8 / 17,2, 2 |
| `/api/piaps` | 694 / 770, 45 | 662 / 730, 45 | 16,0 / 17,9, 1 |
| `/api/piaps?status=ABERTO&top3=true` | 686 / 769, 44 | 624 / 723, 44 | 15,8 / 24,8, 1 |
| `/api/escalonamentos` | 290 / 358, 20 | 279 / 298, 20 | 15,9 / 17,7, 1 |
| `/api/escalonamentos?nivelOrigem=N3` | 363 / 764, 24 | 320 / 366, 24 | 27,8 / 46,4, 1 |

O tempo da API nova visto pelo cliente tem um piso de ~16 ms nesta máquina: a rota `/health`, que só faz `SELECT 1`, também dá 16 ms. O tempo informado pela própria API (`tempo_ms`) é de 3 a 8 ms (18 ms em `escalonamentos?nivelOrigem=N3`). Ou seja, a coluna "API nova" está limitada pelo cliente e pelo sistema, não pela consulta.

### Concorrência (erros / tempo até a última resposta em ms / p95 em ms / respostas por segundo)

| Cenário | Legado original | Legado + índices | API nova |
|---|---|---|---|
| painel × 10 | 0 / 5.891 / 5.889 / 1,7 | 0 / 5.443 / 5.441 / 1,8 | 0 / 74 / 73 / 135,5 |
| painel × 50 | 0 / 25.742 / 24.421 / 1,9 | 0 / 24.133 / 22.734 / 2,1 | 0 / 111 / 106 / 451,0 |
| painel × 150 | 0 / 74.035 / 73.695 / 2,0 | 0 / 72.563 / 71.114 / 2,1 | 0 / 386 / 357 / 389,0 |
| lista de reuniões × 50 | 0 / 14.839 / 14.812 / 3,4 | 0 / 12.941 / 12.865 / 3,9 | 0 / 63 / 60 / 800,3 |
| lista de reuniões × 150 | 0 / 42.287 / 42.157 / 3,5 | 0 / 43.541 / 43.399 / 3,4 | 0 / 210 / 190 / 713,5 |

## Observações

- Na primeira tentativa, sem a espera por `TIME_WAIT`, o legado devolveu erros ("Failed to connect to 127.0.0.1:55432") a partir da carga de 150 no painel e em todas as cargas seguintes, com ~8.000 sockets em `TIME_WAIT` para a porta do banco. É consequência de abrir uma conexão por consulta (14.400 conexões numa carga só), não de o Postgres recusar conexões (o erro é do lado do cliente, ao abrir o socket). Na execução final, com a espera, não houve erro. Em produção, sem essa pausa entre rajadas, o legado fica sujeito a isso.
- A API nova nunca passou de 10 conexões simultâneas ao banco.
- Os números do legado variam ±10% entre execuções (cliente, legado e banco dividem a mesma CPU); diferenças de 5% a 10% entre "legado original" e "legado + índices" estão no ruído.
