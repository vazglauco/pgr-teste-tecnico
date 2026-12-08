# CR Digital: API e interface

Substituto do legado em .NET do módulo de rotinas industriais do CR Digital: uma API em Node 24 (NestJS sobre Fastify, Kysely, PostgreSQL) e uma interface em React que consome as seis rotas. O contrato das respostas é o mesmo do legado; o que muda é o custo de cada resposta (de 20 a 272 consultas por tela para 1 ou 2) e alguns valores que o legado calculava errado.

Documentos: [enunciado da empresa](docs/ENUNCIADO.md) · [auditoria do legado](docs/auditoria/AUDITORIA-LEGADO.md) · [decisões técnicas](DECISOES.md) · [comparação de desempenho](docs/desempenho/README.md) · [plano de entrega](docs/PLANO-DE-ENTREGA.md)

## Resultado em números

Medido lado a lado, na mesma máquina e no mesmo banco (detalhes e ressalvas na [D16](DECISOES.md#d16-resultado-de-desempenho)):

- Consultas ao banco por rota: de 20 a 272 (legado) para 1 ou 2.
- Tempo de uma chamada, visto pelo cliente: de 280 a 3.975 ms (legado) para cerca de 16 ms.
- Capacidade: o legado atende cerca de 2 painéis por segundo; a API nova, de 389 a 451. Com 150 painéis simultâneos, a última resposta do legado chega em 74 s; a da API nova, em 0,4 s.

## Subir tudo com Docker

Pré-requisito: Docker com Compose. Não precisa de Node nem de .NET.

```bash
docker compose -f docker-compose.app.yml up --build
```

Um comando sobe, nesta ordem: o banco (PostgreSQL 16), a carga da massa de dados oficial (`sql/`), a migração de índices, a API e a interface. A primeira subida demora alguns minutos: compila as duas imagens e carrega 20 mil reuniões. As seguintes levam segundos, porque a carga detecta que o banco já tem dados e não recarrega.

| O quê | Endereço |
|---|---|
| Interface | http://localhost:8080 |
| API (direto) | http://localhost:3000 (ex.: `/health`, `/api/reunioes`) |
| Banco (para inspeção) | `localhost:55433`, banco `pgr_teste`, usuário `pgr_dev` |

A interface também encaminha `/api` e `/health` para a API, então `http://localhost:8080/api/reunioes` funciona igual.

Para derrubar mantendo os dados: `docker compose -f docker-compose.app.yml down`. Para apagar também o volume do banco e recomeçar do zero: `docker compose -f docker-compose.app.yml down -v`.

Portas e senha podem ser trocadas por variáveis de ambiente, sem editar arquivos: `WEB_PORT` (8080), `API_PORT` (3000), `APP_DB_PORT` (55433, diferente da 55432 do banco do enunciado, para os dois conviverem) e `PGR_DB_PASSWORD` (a senha do enunciado, `pgr_dev_password`, que é a do banco de desenvolvimento deste teste). Exemplo: `WEB_PORT=9000 docker compose -f docker-compose.app.yml up --build`.

## Rodar em desenvolvimento

Pré-requisitos: Node 24 (`.nvmrc`) e Docker.

```bash
npm ci
cp apps/api/.env.example apps/api/.env      # PowerShell: Copy-Item apps/api/.env.example apps/api/.env
```

O `.env` fica em `apps/api/` porque a API o lê da pasta em que roda (`npm run ... -w apps/api` roda dentro de `apps/api`). O exemplo já traz os valores do banco do enunciado (porta 55432, senha `pgr_dev_password`); sem o `.env` a API não sobe, porque a senha é obrigatória.

1. Suba o banco original do enunciado e carregue os dados (porta 55432). Linux/macOS/WSL: `./scripts/carga.sh`. Windows PowerShell: `.\scripts\carga.ps1`.
2. Compile a API e aplique a migração de índices: `npm run build -w apps/api` e depois `npm run migrar -w apps/api` (o `migrar` roda `dist/migrar.js`, que só existe depois do build).
3. Em dois terminais: `npm run dev:api` (porta 3000) e `npm run dev:web` (porta 5173, com proxy de `/api` e `/health` para a API; use `API_URL` para apontar para outra).

O `.env` traz as variáveis `PORT`, `PGR_DB_HOST`, `PGR_DB_PORT`, `PGR_DB_NAME`, `PGR_DB_USER`, `PGR_DB_PASSWORD`, `PGR_DB_POOL_MAX`, `LOG_LEVEL` e `LOG_FORMATO` (`legivel` deixa o log colorido). Os nomes `PGR_DB_*` são os mesmos do legado.

Para rodar a API compilada (como no Docker), depois do build: `npm start -w apps/api`.

## Testes

Não há CI: o repositório não vai para um servidor de integração contínua, e a verificação roda localmente com `npm run lint`, `npm run typecheck` e `npm test`.

| Comando | O que roda | Testes |
|---|---|---|
| `npm test` | Tudo, nos três pacotes (unitários e integração da API, testes da interface) | 381 |
| `npm run test:unit` | Unitários da API: regras de negócio (semáforo, meta, KPIs, tendência, turno, plano em aberto, conversão de número, validação de parâmetros) | 230 |
| `npm run test:integration` | Integração da API contra um PostgreSQL 16 real, subido com Testcontainers e carregado com a massa oficial; confronta as seis rotas com o gabarito do legado e confere o número de consultas. **Exige Docker** (baixa `postgres:16-alpine` na primeira vez) | 125 |
| `npm test -w apps/web` | Testes da interface (React Testing Library, Vitest) | 26 |
| `npm run lint`, `npm run typecheck`, `npm run format:check` | ESLint, TypeScript em todos os pacotes e Prettier | |

## Comparar desempenho com o legado

```bash
npm run build -w apps/api
npm run desempenho
```

Exige o banco do enunciado (`pgr-postgres`, porta 55432, com a massa carregada) e o legado rodando em `http://localhost:3300` (precisa do .NET 8 SDK; veja o [enunciado](docs/ENUNCIADO.md)). Mede o legado sem e com os índices e a API nova, e leva cerca de 25 minutos. Como funciona, o que cada cenário mede e as tabelas completas estão no [README de desempenho](docs/desempenho/README.md).

## Escopo

A solução cobre as 6 rotas de leitura do legado e a interface sobre elas, porque o enunciado pede substituir a API de referência ([D1](DECISOES.md#d1-o-formato-das-respostas-não-muda-os-valores-errados-são-corrigidos)). Ficaram fora os itens de [`docs/use-cases.md`](docs/use-cases.md) que o legado não expõe: reprocessamento histórico, cascateamento N1 para N5, acumulados por período, encerramento e escrita de reuniões e o cálculo do semáforo de prazo do plano (o campo `semaforo` do plano é repassado do banco, como no legado).

## Rotas da API

Todas são `GET`. Os filtros são opcionais, aparados de espaços e, quando inválidos, respondem 400 com a mesma mensagem do legado.

| Rota | Filtros |
|---|---|
| `/health` | Estado da API e do banco (503 se o banco estiver fora) |
| `/api/reunioes` | `plantaId`; `nivel` (`N1` a `N5`); `turno` (`A`/`manha`, `B`/`tarde`, `C`/`noite`; valor desconhecido é ignorado) |
| `/api/reunioes/:id/resumo` | nenhum |
| `/api/dashboard/:plantaId` | `dias`: quantidade de fotos, de 1 a 30 (padrão 10; fora da faixa vira 10). Apesar do nome, não é número de dias ([D6](DECISOES.md#d6-o-parâmetro-dias-mantém-o-significado-do-legado)) |
| `/api/piaps` | `status` (ex.: `ABERTO`); `top3` (`true`, `1` ou `sim`; `false`, `0` ou `nao` filtram o inverso; outro valor é ignorado) |
| `/api/escalonamentos` | `nivelOrigem` e `nivelDestino` (`N1` a `N5`) |

`turno`, `dias`, `status`, `top3`, `nivelOrigem` e `nivelDestino` não aparecem na documentação do legado; foram encontrados lendo o código dele e mantidos ([auditoria](docs/auditoria/AUDITORIA-LEGADO.md)). Toda resposta de lista traz `consultas_sql` e `tempo_ms`, e toda resposta leva o cabeçalho `x-request-id`. As listas devolvem no máximo 12 itens (15 em escalonamentos), como no legado.

## O que mudou em relação ao legado

O formato das respostas é o mesmo ([D1](DECISOES.md#d1-o-formato-das-respostas-não-muda-os-valores-errados-são-corrigidos)). Mudaram só valores que o legado calculava errado ou ao acaso:

- **Cor do semáforo** ([D2](DECISOES.md#d2-uma-regra-de-cor-semáforo-para-todas-as-telas)): uma regra só para o resumo e para o painel. No legado, o mesmo OEE saía verde numa tela e amarelo na outra.
- **Medições do painel** ([D4](DECISOES.md#d4-painel-cada-foto-detalha-no-máximo-uma-medição-por-indicador)): uma por indicador (a mais recente do dia), em vez de "até 8" quaisquer, que às vezes escondiam um indicador.
- **Meta** ([D5](DECISOES.md#d5-meta-vale-a-diária-na-falta-dela-a-do-período-mais-curto)): prioridade DIA, MES, TRIMESTRE, ANO, em vez de uma qualquer; o `tipo_periodo` deixa de variar ao acaso.
- **Erros** ([D13](DECISOES.md#d13-erros-logs-e-configuração), [D14](DECISOES.md#d14-validação-de-parâmetros-e-números-em-texto)): mesmo formato `{ "erro": ... }`, mas o erro inesperado não vaza a mensagem da exceção (devolve `id_requisicao`, que aparece no log), o banco fora do ar vira 503 em vez de 500, ids maiores que `integer` respondem "inexistente" em vez de 500, e a vírgula decimal em overrides é lida como decimal, não como separador de milhar.
- **Ordenação**: listas que o legado deixava sem `ORDER BY` agora têm ordem definida, a que o gabarito já mostrava ([D15](DECISOES.md#d15-estratégia-de-consulta-por-rota-e-índices)).

Todas as decisões, com alternativas e consequências, estão no [DECISOES.md](DECISOES.md).

## Mapa do repositório

```
apps/api/            API: NestJS 12 sobre Fastify, Kysely, pino, zod
  src/dominio/         regras de negócio puras (semáforo, meta, KPIs, turno, validação)
  src/modulos/         uma pasta por rota: controller, consulta SQL, montagem da resposta
  src/infra/           banco, contexto da requisição (contagem de consultas), HTTP
  src/migrar.ts        migração de índices (node dist/migrar.js)
  test/                integração com Testcontainers e gabarito do legado
  Dockerfile           imagem da API (também roda a migração)
apps/web/            Interface: React 19, Vite, React Router, TanStack Query
  nginx.conf, Dockerfile  estáticos + proxy de /api e /health
packages/contratos/  tipos das respostas, compartilhados entre API e interface
docker/carga.sh      carga idempotente usada pelo compose
docker-compose.app.yml  solução completa (um comando)
docs/                ENUNCIADO.md, auditoria do legado, desempenho, plano de entrega
DECISOES.md          decisões técnicas (D1 a D18)
-- material da empresa, sem alterações --
legado/  sql/  scripts/  docker-compose.yml  docs/use-cases.md
```
