# Plano de entrega

A entrega é construída em **7 fases, um commit por fase** (a fase 0 tem dois, para separar o material original). A ordem foi pensada para que quem avalia leia o histórico do Git como uma história: primeiro o problema, depois as decisões, a fundação, as regras, as consultas, a interface e a entrega.

Cada commit deixa o projeto **funcionando** (compila e os testes passam). As mensagens seguem o padrão Conventional Commits (`tipo: descrição`), e o corpo da mensagem lista o que a fase entrega.

---

## Visão geral

| Fase | Commit | O que entrega |
|---|---|---|
| 0 | `chore: importa material original do teste técnico`<br>`docs: auditoria do legado, decisões e plano de entrega` | O material da empresa intacto; depois, o problema entendido e as escolhas registradas, antes de qualquer código |
| 1 | `feat: fundação do monorepo e da API` | API de pé, banco conectado, erros tratados, testes de integração prontos |
| 2 | `feat: regras de negócio com testes unitários` | Regras como funções puras, todas testadas |
| 3 | `feat: rotas de consulta otimizadas` | As 5 rotas de consulta com SQL otimizado (o `/health`, sexta rota, veio na fase 1), índices e testes de contrato |
| 4 | `perf: comparação de desempenho com o legado` | Antes × depois medido |
| 5 | `feat: interface web` | As telas em React consumindo a API |
| 6 | `build: docker compose e README` | Tudo sobe com um comando e passa numa auditoria independente |

---

## Fase 0: ponto de partida

É a única fase com dois commits. O material da empresa fica sozinho no primeiro, para que todo o trabalho apareça como diferença sobre o que foi entregue.

**Commit 1:** `chore: importa material original do teste técnico`
- Conteúdo do zip da empresa, intacto, com um `.gitignore` (para não versionar `bin/`, `obj/` e `node_modules/`).

**Commit 2:** `docs: auditoria do legado, decisões e plano de entrega`
- `docs/auditoria/`: auditoria, scripts de medição, `baseline.json` e gabarito de respostas do legado.
- `DECISOES.md` (D1 a D12) e este plano.

**Pronto quando:** quem abrir o repositório entende o problema e as escolhas antes de ver qualquer código.

---

## Fase 1: fundação

**Commit:** `feat: fundação do monorepo e da API`

- Monorepo com npm workspaces (`apps/api`, `apps/web`, `packages/contratos`), TypeScript, ESLint, Prettier, Node 24.
- `packages/contratos`: tipos de todas as respostas e erros, escritos a partir do gabarito do legado.
- API NestJS sobre Fastify:
  - configuração por variáveis de ambiente, validada na subida;
  - `/health` (200 com banco ok, 503 com banco fora).
- Banco: pool `pg` + Kysely, tipos das tabelas, encerramento limpo.
- Erros:
  - 400, 404 e 405 no formato do legado;
  - 500 genérico, sem detalhe interno;
  - logs em JSON com id por requisição.
- Testes de integração: Testcontainers sobe o Postgres 16, aplica o schema e carrega a massa oficial; helper de comparação com o gabarito do legado.
- `DECISOES.md`: **D13**, erros, logs e configuração.

**Pronto quando:** `npm test` sobe um Postgres real com os dados e o `/health` passa.

---

## Fase 2: regras de negócio

**Commit:** `feat: regras de negócio com testes unitários`

Funções puras, sem banco e sem framework, com os testes escritos antes do código:

- semáforo único (D2), valor efetivo e conversão de número com vírgula, incluindo os limites exatos e o caso da medição 1540;
- validação de todos os parâmetros, com as mesmas regras e mensagens do legado;
- prioridade de meta (D5), plano em aberto, tendência e faixas de turno.

**Pronto quando:** todas as regras da seção 8 da auditoria estão cobertas, com os casos de borda.

---

## Fase 3: rotas

**Commit:** `feat: rotas de consulta otimizadas`

Cada rota com a consulta, os índices (como migração), o teste de integração e o teste de contrato:

| Rota | Legado → meta |
|---|---|
| `GET /api/reunioes` | 61 → 1 consulta |
| `GET /api/reunioes/:id/resumo` | 24–33 → 1 a 2 |
| `GET /api/piaps` | 45 → 1 |
| `GET /api/escalonamentos` | 16–29 → 1 |
| `GET /api/dashboard/:plantaId` (D4, D5, D6) | 96–272 → 2 |

`DECISOES.md`: **D15**, como cada rota foi resolvida, os índices criados e o `EXPLAIN` antes e depois.

**Pronto quando:** as 5 rotas de consulta passam nos testes de contrato, e as únicas diferenças de valor em relação ao legado são as documentadas.

---

## Fase 4: desempenho

**Commit:** `perf: comparação de desempenho com o legado`

- O script de baseline passa a rodar contra as duas APIs: tempo, consultas e cargas simultâneas (10, 50 e 150).
- A tabela de resultados entra no `DECISOES.md`.

**Pronto quando:** existe um antes × depois medido, reproduzível com um comando.

---

## Fase 5: interface

**Commit:** `feat: interface web`

- Vite, React Router, TanStack Query e Tailwind; cliente HTTP tipado com o pacote `contratos`.
- Telas:
  - lista de reuniões com filtros;
  - resumo da reunião;
  - painel da fábrica com as fotos agrupadas por dia (D3);
  - PIAPs;
  - trilha de escalonamentos.
- Estados de carregando, vazio e erro em todas as telas.
- Testes de componente: cor do semáforo e agrupamento por dia.

**Pronto quando:** as 5 telas funcionam contra a API local e os testes do front passam.

---

## Fase 6: entrega

**Commit:** `build: docker compose e README`

- Dockerfiles da API e da web.
- Compose separado do original, que sobe banco, carga de dados, API e interface (servida por Nginx, que encaminha `/api` para a API).
- Auditoria independente da entrega: uma revisão feita do zero, sem o contexto de quem construiu, que confere os requisitos do enunciado, o contrato contra o gabarito do legado, os números citados nos documentos (refazendo as medições), os testes, o desempenho e o passo a passo do README numa instalação limpa. Os achados são corrigidos antes do commit. Não há CI: o repositório não vai para um servidor de integração contínua, e a mesma verificação (lint, tipos e testes) roda localmente com `npm test`.
- README da solução: como rodar, testar e medir, mapa do repositório e links para a auditoria e as decisões.

**Pronto quando:** numa máquina só com Docker, um comando sobe tudo, o README leva do zero à tela funcionando e a auditoria independente não deixa achado bloqueante ou importante em aberto.

---

## Regras para todos os commits

- Cada commit compila e passa nos testes que já existem.
- Toda mudança de comportamento em relação ao legado aponta para a decisão que a justifica.
- O material original da empresa (`legado/`, `sql/`, `scripts/`, `docker-compose.yml`, `docs/use-cases.md`) não é alterado.
- Cada fase foi commitada ao ser concluída, depois de revisada e com os testes passando. Todo o trabalho aconteceu em um único dia, por isso as datas dos commits são próximas.
