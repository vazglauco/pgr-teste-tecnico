# Decisões técnicas — nova aplicação do CR Digital

Este documento registra as decisões tomadas na construção da aplicação que substitui o legado. Para cada uma, explico o contexto, as alternativas consideradas, a escolha e o que ela implica.

As decisões partem do que foi descoberto na [auditoria do legado](docs/auditoria/AUDITORIA-LEGADO.md), onde estão os números medidos e os exemplos citados aqui.

---

## D1. O formato das respostas não muda; os valores errados são corrigidos

**Contexto.** O teste pede uma solução que *substitua* a aplicação de referência e descreve o legado como fonte dos "contratos de dados e do comportamento esperado". Substituir significa que quem consome a API hoje continua funcionando sem alterar nada. Ao mesmo tempo, a auditoria encontrou valores errados que o usuário enxerga (cor do OEE, medições escolhidas ao acaso no painel).

**Alternativas.**
- *Cópia fiel, bugs incluídos:* zero risco de quebrar quem consome, mas entrega a mesma informação errada, só que mais rápido.
- *Redesenhar as respostas:* corrige tudo, mas quebra todos os consumidores.
- *Formato fixo, valores corrigidos:* mesmos endereços, filtros, campos, tipos, estrutura, limites e códigos de erro; só o conteúdo errado muda.

**Escolha.** Formato fixo, valores corrigidos. Cada correção está listada neste documento e coberta por teste.

**Escopo.** Substituir a aplicação de referência é cobrir as seis rotas de leitura do legado e a interface sobre elas. Os itens de `docs/use-cases.md` que o legado não expõe ficaram fora (lista no README, seção "Escopo").

**Consequência.** Os testes de contrato comparam a **estrutura** de cada resposta com o gabarito salvo do legado (`docs/auditoria/baseline/respostas/`). Os **valores** são comparados um a um, menos onde uma correção documentada justifica a diferença.

---

## D2. Uma regra de cor (semáforo) para todas as telas

**Contexto.** O legado calcula a cor do indicador em dois lugares, com regras diferentes. No resumo da reunião, um OEE entre 75% e 85% sai verde; no painel, sai amarelo. A mesma medição (ex.: medição 1540, OEE 80,25%) aparece com as duas cores. Isso afeta 28% das medições de OEE.

**Escolha.** Uma função única, usada pelo resumo e pelo painel:
- OEE (quanto maior, melhor): verde a partir do limite verde (85), amarelo a partir do limite amarelo (75), vermelho abaixo.
- Delay, Speed Loss e Waste (quanto menor, melhor): verde até o limite verde, amarelo até o limite amarelo, vermelho acima.
- O valor avaliado é o override, quando existe; senão, o realizado.

**Consequência.** No resumo, o campo `semaforo` passa a sair AMARELO para OEE entre 75% e 85%. É a regra que o painel já usava e a única coerente com os limites cadastrados.

**Direção.** O legado decide se "maior é melhor" olhando o nome do indicador (`== "OEE"`). A função nova não olha o nome: se o limite verde é maior que o amarelo (OEE, 85 e 75), maior é melhor; senão, menor é melhor (Delay, Speed Loss e Waste). Para os quatro indicadores de hoje o resultado é o mesmo, mas um indicador novo passa a funcionar só com os limites cadastrados, sem alterar código e sem depender de como alguém escreveu o nome.

---

## D3. Painel: as fotos de um mesmo dia aparecem agrupadas, e o agrupamento é feito na tela

**Contexto.** O painel devolve as N "fotos" (snapshots) mais recentes da fábrica. Na base, cada foto corresponde a uma reunião (mesma fábrica e mesma data), e um dia costuma ter várias. Na fábrica 1, as 10 fotos mais recentes cobrem só 3 dias (31/12 três vezes, 30/12 quatro, 29/12 três). Exibidas em lista corrida, parecem 10 dias diferentes.

**Alternativas.**
- *Uma foto por dia:* lista mais limpa, mas descarta as outras reuniões do dia sem critério.
- *Agrupar na API (dia → fotos):* muda a estrutura da resposta, o que viola D1.
- *Agrupar na tela:* a API continua devolvendo a lista de fotos, cada uma com a sua data (`periodo`), e o front-end agrupa por dia.

**Escolha.** Agrupar na tela. Nenhuma informação se perde e o contrato fica intacto.

**Consequência.** Nenhuma na API. A tela mostra "31/12 — 3 fotos", "30/12 — 4 fotos" etc.

---

## D4. Painel: cada foto detalha no máximo uma medição por indicador

**Contexto.** Para cada foto, o legado lista "até 8 medições" da fábrica naquele dia, sem ordenação. Um dia tem tipicamente 17 medições (de 3 a 51), vindas de várias reuniões. Em 80% dos dias há mais de 8, e as exibidas são quaisquer. Em 81 dias (2,2%), um indicador medido some do painel; em 18 deles, o OEE (ex.: fábrica 1, 14/10/2026, sem Speed Loss). O README descreve a rota como "detalhamento dos 4 KPIs da planta (Delay, Speed Loss, Waste, OEE)".

**Alternativas.**
- *Manter 8, ordenadas por id:* resultado estável, mas continua escondendo indicadores.
- *Todas as medições do dia:* completo, mas pesado e repetitivo.
- *Uma por indicador:* bate com a especificação ("os 4 KPIs").

**Escolha.** Uma medição por indicador: a mais recente do dia, ou seja, a de maior id. A lista `kpis` fica com no máximo 4 itens, ordenados pelo id do indicador (Delay, Speed Loss, Waste, OEE).

**Consequência.**
- A estrutura de `kpis` e dos itens não muda; só a quantidade e a escolha.
- Um indicador medido no dia nunca some.
- Só 31% dos dias da massa de dados têm os 4 indicadores medidos; nos demais, aparecem os que existirem. Isso é característica dos dados, não da regra.

---

## D5. Meta: vale a diária; na falta dela, a do período mais curto

**Contexto.** Para a mesma fábrica, indicador e dia, a base costuma ter várias metas de tipos diferentes (DIA, MES, TRIMESTRE, ANO). O legado pega uma qualquer, então o campo `tipo_periodo` do painel varia ao acaso (9.100 de 10.568 combinações). Na massa atual, **o valor da meta é o mesmo em todos os tipos**: Delay 8, Speed Loss 10, Waste 5, OEE 85.

**Escolha.** A prioridade é DIA, depois MES, depois TRIMESTRE, depois ANO. Havendo duas do mesmo tipo, vale a de maior id. Se não houver meta cadastrada, vale a meta padrão do indicador, com `tipo_periodo` igual a "DIA", como no legado.

**Por quê.** O painel compara a medição de um dia; a referência natural é a meta do dia, que existe em 98% dos casos. Quando ela falta, a meta do período mais curto é a mais próxima da medição.

**Consequência.** O `tipo_periodo` passa a ser estável. O valor da meta não muda na massa atual, mas a regra continua correta se, no futuro, as metas por período passarem a ter valores diferentes.

---

## D6. O parâmetro `dias` mantém o significado do legado

**Contexto.** Em `/api/dashboard/:plantaId?dias=N`, o nome sugere "últimos N dias", mas o legado devolve as N fotos mais recentes (de 1 a 30; fora dessa faixa, 10).

**Escolha.** Manter o significado. Mudar faria a mesma chamada devolver outro conjunto de dados, o que quebra quem a usa (D1).

**Consequência.** Fica documentado na API e no README. A tela pede fotos suficientes para cobrir o período que quer mostrar.

---

## D7. Backend em Node 24 com NestJS sobre Fastify

**Contexto.** O teste permite .NET 10 ou Node com TypeScript. A vaga pede Node e React. O time que avalia mantém um sistema .NET.

**Alternativas.**
- *Express:* o mais conhecido, mas antigo. Não valida nem tipa nada por conta própria, e a organização do código fica toda por conta de quem escreve.
- *Fastify puro:* rápido e enxuto, mas também deixa a arquitetura (camadas, injeção de dependência) por conta de quem escreve.
- *NestJS:* organiza o código em módulos, controllers e services, com injeção de dependência, e traz validação e ferramentas de teste prontas.

**Escolha.** NestJS, usando o Fastify como servidor HTTP por baixo (o Nest permite trocar o servidor padrão, que é o Express).

**Por quê.**
- A estrutura do Nest corresponde à do ASP.NET: controller recebe a requisição, service tem a regra, repositório fala com o banco, dependências são injetadas. Quem vem do .NET lê o projeto sem esforço.
- O Fastify por baixo responde mais rápido que o Express. Num teste cujo tema é desempenho, não faz sentido abrir mão disso.
- Node 24 é a versão LTS atual.

**Consequência.** Há mais estrutura (módulos, decorators) do que 6 rotas de leitura exigiriam. Aceito esse custo em troca de uma organização que escala e que o avaliador reconhece.

---

## D8. Acesso ao banco com Kysely (query builder), sem ORM

**Contexto.** A auditoria mostrou que o problema do legado é o jeito de consultar: 20 a 272 consultas por tela, uma por item. As 6 rotas são todas de **leitura com agregação**: juntar reunião com presença, pilares, indicadores, planos, PIAPs e comentários numa resposta só; pegar "a medição mais recente de cada indicador no dia" (D4); escolher a meta por prioridade (D5); seguir a cadeia de escalonamentos. Não há nenhuma escrita.

**Alternativas.**
- *ORM (Prisma, TypeORM):* o mais comum em projetos Node, e ótimo para cadastro (criar, alterar, validar relacionamentos).
- *SQL puro com o driver `pg`:* controle total, mas os resultados chegam sem tipo e as consultas viram strings soltas.
- *Query builder tipado (Kysely):* escreve SQL de verdade, em código TypeScript, com o compilador conferindo nomes de tabelas, colunas e o tipo de cada resultado.

**Por que não ORM.**
1. **O ORM esconde a consulta, e a consulta é justamente o que está sendo avaliado.** Num teste sobre eliminar consultas ruins, o SQL precisa ficar explícito no código, e não escondido atrás de relacionamentos do ORM.
2. **O ORM incentiva o mesmo erro do legado.** Navegar por relacionamentos (`reuniao.participantes`, `piap.comentarios`) do jeito mais natural do ORM gera várias consultas por requisição. Evitar isso exige conhecer a fundo o que o ORM faz por baixo, e então já não há ganho em usá-lo.
3. **As consultas necessárias não cabem bem num ORM.** "A mais recente de cada indicador por dia" (`DISTINCT ON`), agregar listas em JSON dentro de uma consulta (`json_agg`), `LATERAL` e a escolha de meta por prioridade obrigariam a escrever SQL cru dentro do ORM, perdendo a tipagem que justificaria usá-lo.
4. **O banco é legado e não pode mudar.** Comentário polimórfico sem chave estrangeira e números guardados como texto atrapalham o mapeamento de um ORM, que pressupõe um modelo bem formado.

**Escolha.** Kysely, com o driver `pg` e pool de conexões. Os tipos das tabelas são escritos a partir do `schema.sql`.

**Consequência.**
- O SQL fica legível e revisável no próprio código, com segurança de tipos.
- Todas as consultas são parametrizadas, o que elimina o risco de SQL injection do legado.
- Os índices novos entram como migração do próprio Kysely.
- Se o sistema ganhar cadastro no futuro, um ORM pode ser usado só na escrita, deixando o Kysely na leitura. É o mesmo padrão comum no .NET: EF Core para escrever, Dapper para ler.

---

## D9. Testes: Vitest para regras, Testcontainers para integração, gabarito do legado para contrato

**Escolha.**
- **Unitários (Vitest):** cada regra de negócio é uma função pura, testada sem banco: semáforo, valor efetivo, conversão de número com vírgula, escolha de meta, plano em aberto, tendência e validação de parâmetros.
- **Integração (Testcontainers):** a suíte sobe uma vez um Postgres 16 real em container, aplica o `schema.sql`, carrega a massa oficial (seed 20261130) e os índices, e chama as rotas pela API.
- **Contrato:** a resposta de cada rota é comparada com o gabarito salvo do legado (`docs/auditoria/baseline/respostas/`). A estrutura tem de ser idêntica; os valores também, exceto onde uma correção documentada (D2, D4, D5) explica a diferença.
- **Front-end:** testes de componente com Vitest e Testing Library para as partes com lógica (cor do semáforo, agrupamento por dia).

**Por que Vitest e não Jest.** O plano começou com Jest, o padrão histórico do NestJS. Na fase 1 apareceu o impedimento: o NestJS 12 e o Kysely 0.29 são distribuídos só como módulos ES (ESM), e o Jest ainda trata ESM como experimental. O próprio modelo oficial de projeto do NestJS 12 já usa Vitest. Com isso a API passou a ser ESM (`"type": "module"`, imports com `.js`), e front e back usam o mesmo executor de testes.

**Alternativa descartada.** PGlite (Postgres compilado para WebAssembly, sem Docker). Seria cômodo, mas não é o Postgres que roda em produção. Como o ambiente do teste já exige Docker, o Testcontainers testa contra o banco real.

---

## D10. Front-end com React e Vite, sem Next.js

**Contexto.** O perfil fullstack exige uma interface. Ela tem 5 telas de consulta (reuniões, resumo, painel, PIAPs, escalonamentos), todas consumindo a API desta solução. Não há login, SEO, páginas públicas nem conteúdo que precise ser gerado no servidor.

**Por que não Next.js.** O Next resolve problemas que esta tela não tem: renderização no servidor, SEO, rotas de API próprias, cache de páginas. Usá-lo aqui traria um segundo servidor Node para rodar e manter, e uma camada de conceitos (componentes de servidor e de cliente, estratégias de cache) sem benefício para o usuário. Para uma interface interna e pequena, que só consome uma API, um aplicativo estático é mais simples de construir, testar e servir.

**Escolha.**
- React com Vite: build rápido; o resultado são arquivos estáticos servidos por um servidor web simples.
- TanStack Query para as chamadas à API: cuida de carregamento, erro, cache e recarga.
- React Router para a navegação.
- Tailwind para o visual.

**Consequência.** Se um dia a interface precisar de SEO ou de renderização no servidor, migrar de Vite para Next é viável, porque os componentes React continuam os mesmos.

---

## D11. Um repositório com três pacotes: `api`, `web` e `contratos`

**Escolha.** Monorepo com npm workspaces:
- `apps/api`: backend NestJS;
- `apps/web`: front-end React;
- `packages/contratos`: tipos TypeScript das respostas da API, usados pelos dois lados.

**Por quê.** A API e a tela falam o mesmo idioma. Se um campo do contrato mudar, o compilador aponta o erro na API e na tela ao mesmo tempo. Num projeto cujo pilar é manter o contrato (D1), os tipos compartilhados são a primeira linha de defesa.

---

## D12. Tudo sobe com Docker Compose

**Escolha.** Um arquivo compose da aplicação, separado do `docker-compose.yml` original (que não é alterado), sobe o banco, a API e a interface com um comando. A interface é servida por um servidor web que também encaminha `/api` para a API, o que evita configuração de CORS.

**Por quê.** Quem avalia roda a solução inteira sem instalar Node nem configurar nada além do Docker, que o teste já exige.

**Como ficou (`docker-compose.app.yml`).** Serviços `banco`, `carga`, `migrar`, `api` e `web`, nessa ordem, cada um esperando o anterior ficar saudável ou terminar com sucesso.
- **Porta do banco 55433** no host (`APP_DB_PORT`), para não colidir com o banco do enunciado (55432), que pode estar rodando ao mesmo tempo. API na 3000 (`API_PORT`) e interface na 8080 (`WEB_PORT`). Dentro da rede do compose tudo usa as portas padrão. O volume é próprio (`cr_digital_dados`): o banco do enunciado nunca é tocado.
- **Carga idempotente e atômica** (`docker/carga.sh`): aplica o schema oficial (que já é `IF NOT EXISTS`) e, só se `reuniao` estiver vazia, faz `TRUNCATE` e todos os `COPY` (mesmas colunas de `scripts/carga.sh`) numa única transação; o `ANALYZE` vem depois. Subir de novo não recarrega os 33 MB de CSV, e uma carga interrompida no meio não deixa nada pela metade: a transação é desfeita e a próxima subida carrega tudo. É um script próprio porque o `scripts/carga.sh` do enunciado depende de Node e de `docker compose exec` no host, que não existem dentro de um container.
- **Mesma imagem para migração e API:** `migrar` roda `node dist/migrar.js` e termina; a API só sobe depois (`service_completed_successfully`). A imagem final tem só dependências de produção e roda como usuário `node`.
- **Senha por variável** (`PGR_DB_PASSWORD`), com o padrão do enunciado; nenhum segredo novo no repositório.
- **Enunciado movido** para `docs/ENUNCIADO.md` (conteúdo intacto), para o `README.md` da raiz descrever a solução.

---

## D13. Erros, logs e configuração

**Erros.** As respostas de erro mantêm o **formato** do legado (`{ "erro": ... }` com os mesmos campos auxiliares), não os seus defeitos:
- rota inexistente → 404 `{ erro, caminho }`; método diferente de GET → 405 `{ erro, metodo_recebido }`, idênticos ao gabarito;
- erro inesperado → 500 `{ erro: "Erro interno", id_requisicao }`. O legado devolvia a mensagem da exceção ao cliente; aqui o detalhe vai só para o log, e o `id_requisicao` liga a resposta à linha do log;
- `/health` com o banco fora do ar responde **503** ("serviço indisponível") em vez do 500 do legado, que indica defeito da própria API. O corpo mantém o formato, mas o `detalhe` passa a ser uma frase fixa: o legado repassava a mensagem do driver do banco.

**Rotas de borda.** O legado roteia por `StartsWith`/`EndsWith`; a API nova casa a rota exata. Comportamento novo intencional, conferido com `curl` nas duas APIs: `/api/dashboard/` (legado 400 "ID de planta inválido", nova 404 "Rota não encontrada"), `/api/dashboard/1/extra` (legado 200, nova 404), `/api/reunioes//resumo` (legado 400, nova 404) e `/api/reunioes/1/x/resumo` (legado 200, nova 404). Também muda o campo `servico` do `/health`: `cr-digital-legado` vira `cr-digital-api`.

**Rastreio.** Toda resposta leva `x-request-id` (reaproveitado se o cliente enviar um) e `x-content-type-options: nosniff`. Barra final na URL é aceita, como no legado.

**Logs.** JSON estruturado com pino (uma linha por requisição, com id, rota, status e tempo), cabeçalhos de autenticação e cookies omitidos. `LOG_FORMATO=legivel` deixa o log colorido para desenvolvimento.

**Configuração.** Variáveis de ambiente com os **mesmos nomes do legado** (`PGR_DB_*`), validadas com zod na subida: se algo estiver errado, a API lista todos os problemas e não sobe. A senha do banco é obrigatória e não tem valor padrão no código (o legado tinha a senha escrita no fonte). Porta padrão 3000. O pool de conexões é reaproveitado (o legado abria uma conexão nova por consulta) e limitado por `PGR_DB_POOL_MAX`, com tempo máximo de 15 s por consulta.

---

## D14. Validação de parâmetros e números em texto

**Contexto.** Os filtros chegam como texto e `override_valor` e `meta_indicador.valor` são `varchar`. O legado valida à mão, em cada rota, e converte número de um jeito que tem um defeito escondido.

**Escolha.**
- **Mensagens iguais às do legado**, com o mesmo formato de erro (`plantaId inválido` com `valor_recebido`, `nivel inválido` com `valores_aceitos`, `Filtro de status inválido` etc.). Todo parâmetro é aparado; vazio ou só espaço vale como ausente. `turno` e `top3` desconhecidos são ignorados, sem erro, como no legado; `dias` fora de 1 a 30 vira 10 (D6).
- **Vírgula decimal aceita.** Número em texto é convertido só se for `-?dígitos` com ponto ou vírgula decimal; o resto vira "sem valor". O legado usa `double.TryParse` com `NumberStyles.Any`, que trata a vírgula como separador de milhar: "80,25" viraria 8025. Hoje o defeito é latente (na massa, 4.974 overrides com ponto e nenhum com vírgula), mas bastaria um override digitado em português para o semáforo errar.
- **Id acima de `integer` responde como inexistente.** Um id só com dígitos mas maior que 2147483647 tem formato válido; só não pode existir. O legado dava 500 no dashboard (`int.Parse` estoura) e passava o número cru ao SQL. Aqui a validação devolve "inexistente" e a rota responde vazio ou 404 sem consultar o Postgres, que reclamaria de valor fora da faixa. Zeros à esquerda valem o número ("007" é 7).
- **Fallback de tendência não reproduzido.** A tendência vem do `kpi_json` da foto (`tendencia`, depois `trend`, senão ESTAVEL). O legado tem ainda um cálculo de reserva, que compara o OEE com o da foto anterior, mas ele só roda quando o JSON não pode ser lido, o que não acontece numa coluna `jsonb`. Na massa, 100% das fotos têm `tendencia`. O cálculo de reserva não volta.

**Consequência.** As regras são funções puras em `apps/api/src/dominio/`, cobertas por testes unitários, e as rotas só traduzem o resultado em resposta.

---

## D15. Estratégia de consulta por rota e índices

**Contexto.** O legado faz de 20 a 272 consultas por tela, uma por item (N+1), e o banco só tem índices nas chaves primárias (auditoria, seção 3). A meta do plano é um número **fixo** de consultas por rota, que não cresça com os dados.

**Técnica escolhida.** Em todas as rotas, a página sai primeiro (filtro, ordem, limite, numa CTE) e, **só para essas poucas linhas**, o banco agrega o que falta com `LATERAL` e `json_agg`: contagens, listas aninhadas, a planta, o autor. As alternativas eram:
- *Poucas consultas com `= ANY($1)`* (uma por tabela filha, juntando na aplicação): também tem número fixo de consultas, mas manda mais idas ao banco e obriga a montar os agrupamentos em código. Fica reservado para o caso em que uma consulta única fique ilegível. Não foi preciso.
- *Um `JOIN` único entre todas as tabelas filhas:* multiplica as linhas (participantes × pilares × medições × …) e obriga a desfazer o produto cartesiano na aplicação. Cada parte vem como uma lista JSON própria, então não há multiplicação.

Datas e horas saem do banco já como texto (`::text`), no formato do contrato; o `json_agg` não as reformata. As regras de negócio continuam nas funções de `dominio/` (semáforo, meta, KPIs, tendência, plano em aberto, conversão de número): o SQL busca, o código decide. Todo valor do usuário vai como parâmetro. As consultas usam o builder tipado do Kysely (`with`, `leftJoin`, `jsonArrayFrom`/`jsonObjectFrom`, `distinctOn`), com o tipo de cada linha inferido; as listas aninhadas saem como subconsultas correlacionadas só sobre as linhas da página (o mesmo efeito do `LATERAL`, com a mesma ordem de tempo); `sql` aparece só em trechos pontuais (`extract(hour ...)` do turno). O `EXPLAIN` abaixo, conferido de novo, vale para o SQL que o Kysely gera (mesma ordem de tempo e mesma forma de plano).

| Rota | Consultas (legado → novo) | Como |
|---|---|---|
| `GET /api/reunioes` | 61 → **1** | Página de 12 reuniões; planta por `LEFT JOIN`; presença, problemas e planos por `LATERAL` (índices por `reuniao_id`). Os planos voltam como lista pequena (concluído, status) e `planoEstaEmAberto` decide quais estão abertos. |
| `GET /api/reunioes/:id/resumo` | 24–33 → **1** | Uma linha de reunião com seis listas JSON (participantes, pilares, indicadores, planos com seus comentários, problemas com seus escalonamentos, comentários), cada uma por subconsulta correlacionada com índice. Semáforo por `calcularSemaforo` (D2). Reunião inexistente também custa 1 consulta, como no legado. |
| `GET /api/piaps` | 45 → **1** | Página de 12; autor por `LEFT JOIN`; escalonamentos e os 5 comentários mais recentes (com o nome do autor) por `LATERAL`. |
| `GET /api/escalonamentos` | 16–29 → **1** | Página de 15; o problema e o escalonamento anterior por `LEFT JOIN` na chave primária. A cadeia de saltos seguintes, que o legado percorria só para uma estatística em memória que ninguém lê, não é buscada. O número deixa de depender de quais telas foram abertas antes (era 28 ou 20). |
| `GET /api/dashboard/:plantaId` | 96 (10 fotos) e 272 (30 fotos) → **2** | (1) a planta, que decide o 404; (2) as N fotos, cada uma com, por `LATERAL`, a medição mais recente de cada indicador do dia (`DISTINCT ON (indicador_id)` ordenado por id decrescente, D4) e as metas do dia. `escolherMeta` aplica a regra do D5, `tendenciaDoSnapshot` lê a tendência e `kpisDoSnapshot` garante o formato (uma por indicador, na ordem do indicador). Uma só consulta não valeria o ganho: obrigaria a repetir a planta em cada foto e a tratar o caso sem fotos. |

`consultas_sql` e `tempo_ms` vêm do contexto da requisição (AsyncLocalStorage aberto pelo middleware). Conferi que o contexto chega até a consulta com o Nest sobre Fastify e que requisições simultâneas não misturam as contagens (teste com 60 chamadas em paralelo), então o mecanismo não precisou mudar. Os testes de integração também confrontam o `consultas_sql` informado com o contador do `/health`, que conta o que o Postgres de fato recebeu.

### Ordenações que o legado não tinha

O legado deixava várias listas sem `ORDER BY` (saíam na ordem física da tabela). Agora todas têm ordem, e a escolhida é a que o gabarito já mostrava, para o contrato não mudar:

- resumo: participantes por `pessoa_id`; pilares por `ordem` e depois `pilar_id`; medições, planos, problemas, escalonamentos e comentários (da reunião e de cada plano) por `id` crescente;
- PIAPs: os "5 mais recentes" por `criado_em` decrescente e **`id` decrescente**. Todos os comentários têm a mesma hora (12:30), então só o dia separa uns dos outros, e 2 comentários no mesmo dia empatavam (ex.: problema 61); o `id` desempata, e o resultado fica o mesmo a cada chamada;
- painel: fotos por data e `id` decrescentes (como no legado); KPIs por `indicador_id` (D4).

### Índices (migração `0001-indices`)

Criados com `CREATE INDEX IF NOT EXISTS` pelo `Migrator` do Kysely, sem alterar nenhuma coluna nem o `sql/schema.sql`. `npm run migrar -w apps/api` (depois do `build`) aplica no banco configurado pelas mesmas variáveis `PGR_DB_*` da API; a suíte de integração aplica depois de carregar a massa. A migração tem `down`.

| Índice | Atende | Antes |
|---|---|---|
| `piap (reuniao_id)` | total de problemas por reunião; problemas do resumo | leitura de 8.000 linhas por reunião |
| `plano_acao (reuniao_id)` | planos por reunião | 18.000 linhas por reunião |
| `indicador_valor (reuniao_id)` | indicadores do resumo | 64.000 linhas |
| `comentario (entidade_tipo, entidade_id, criado_em desc, id desc)` | comentários da reunião, do plano e do problema (os 5 mais recentes já saem na ordem) | 25.000 linhas |
| `escalonamento (piap_id, id)` | escalonamentos de um problema | 13.223 linhas |
| `dashboard_snapshot (planta_id, periodo desc, id desc)` | as N fotos mais recentes, sem ordenar | 12.000 linhas |
| `indicador_valor (planta_id, periodo, indicador_id, id desc)` | medição mais recente por indicador no dia (`DISTINCT ON`: o índice restringe cada foto a cerca de 19 linhas, ordenadas em memória, custo desprezível) | 64.000 linhas por foto |
| `meta_indicador (planta_id, periodo, indicador_id)` | metas do dia | 64.000 linhas por foto |
| `reuniao (planta_id, nivel, id)` | filtro de planta e nível juntos, já na ordem de `id` | 20.000 linhas |

`reuniao_usuario` e `reuniao_pilar` não precisaram de índice: a chave primária delas já começa por `reuniao_id`. Também não criei índice para `status`/`top3` dos PIAPs nem para os níveis dos escalonamentos: com 8.000 e 13.000 linhas, a varredura pela chave primária ou da tabela inteira custa 1 a 2 ms, e um índice a mais só encareceria escrita sem ganho que se meça.

### Efeito medido (`EXPLAIN (ANALYZE, BUFFERS)`, Postgres 16 do ambiente de desenvolvimento, massa oficial)

Mesmas consultas, antes e depois dos índices (`Buffers` são páginas lidas do cache; é a medida estável, o tempo oscila de uma execução para outra):

| Consulta | Tempo antes → depois | Páginas lidas antes → depois | Varreduras de tabela inteira antes → depois |
|---|---|---|---|
| Lista de reuniões (`plantaId=1`) | 34,9 ms → 0,4 ms | 8.262 → 104 | `piap` (12 × 8.000 linhas) e `plano_acao` (12 × 18.000) → nenhuma |
| Resumo da reunião 106 | 14,6 ms → 2,1 ms | 3.505 → 56 | `indicador_valor`, `piap`, `plano_acao`, `comentario`, `escalonamento` → só as tabelas de 4 a 180 linhas |
| Painel, 30 fotos | 517,7 ms → 5,7 ms | 58.016 → 1.283 | `indicador_valor` e `meta_indicador` (30 × 64.000 linhas cada) e `dashboard_snapshot` → nenhuma |
| PIAPs (`status=ABERTO&top3=true`) | 34,7 ms → 2,6 ms | 9.808 → 366 | `escalonamento` (12 × 13.223) e `comentario` (12 × 25.000) → nenhuma; sobra a leitura de `piap` para o filtro |
| Reuniões (`plantaId=12&nivel=N5`, turno B) | 1,6 ms → 0,2 ms | | `reuniao` inteira (20.000) → busca pelo índice |
| Escalonamentos | 0,2 ms → 0,2 ms | 66 → 66 | nenhuma (a chave primária já resolve; sem ganho, nem era esperado) |

Os "antes" já são as consultas novas (uma só por rota) sem os índices; ou seja, a tabela mostra o que os índices acrescentam. O ganho da troca de N+1 por uma consulta está na medição de ponta a ponta, com a API nova no mesmo banco (mediana de 20 chamadas seguidas, `tempo_ms` informado pela própria resposta):

| Rota | Legado | Nova, sem índices | Nova, com índices |
|---|---|---|---|
| `/api/reunioes` | 965 ms, 61 consultas | 21 ms | 3 ms |
| `/api/reunioes/1/resumo` | ~440 ms, 28 consultas | 13 ms | 6 ms |
| `/api/dashboard/1` (10 fotos) | 1.694 ms, 96 consultas | 85 ms | 5 ms |
| `/api/dashboard/1?dias=30` | 4.725 ms, 272 consultas | 265 ms | 7 ms |
| `/api/piaps` | 805 ms, 45 consultas | 34 ms | 4 ms |
| `/api/escalonamentos` | 347 ms, 20–28 consultas | 4 ms | 4 ms |

Na massa de hoje, o pool de conexões e a consulta única já derrubam o tempo; os índices garantem que ele **não volte a crescer** com a base (as buscas por `reuniao_id` e por dia passam de proporcionais ao tamanho da tabela para proporcionais ao que é devolvido). A medição sob carga está na [D16](#d16-resultado-de-desempenho).

### Diferenças de valor em relação ao legado

São só as documentadas: o semáforo do OEE entre 75% e 85% no resumo (D2: a medição 1540 passa de VERDE para AMARELO), os `kpis` do painel (D4: no máximo um por indicador, o de maior id do dia) e o `tipo_periodo` da meta (D5). Fora isso, os testes de contrato comparam todos os valores dos 13 gabaritos com a resposta da API e passam.

**Consequência.** O custo de cada rota é conhecido e constante; os testes de integração fixam o número de consultas (`consultas_sql` = 1, 1, 1, 1 e 2), então um N+1 que volte por descuido quebra a suíte.

---

## D16. Resultado de desempenho

**Contexto.** A fase 4 mede o legado e a API nova lado a lado, com o mesmo script (`npm run desempenho`, em `docs/desempenho/`), no mesmo banco e na mesma máquina. Como os índices da D15 estão no banco que o legado também usa, o legado foi medido duas vezes: **sem os índices** (como foi entregue) e **com os índices**. Assim se separa o que vem dos índices do que vem de pool de conexões e fim do N+1. Ressalvas: cliente, legado, API nova e Postgres (Docker) rodam na mesma máquina (Core i7-8565U, 8 núcleos lógicos, 15,9 GB), o pool da API nova é de 10 conexões, e a execução final não teve erro nem timeout (sobre a primeira tentativa, veja o último item abaixo). O arquivo completo está em `docs/desempenho/resultados/2026-12-08T17-58-45-780Z.json`.

**Sequencial** (20 chamadas depois de 3 de aquecimento; mediana / p95 em ms do ponto de vista do cliente, e consultas SQL):

| Rota | Legado original | Legado + índices | API nova |
|---|---|---|---|
| `/api/reunioes` | 853 / 912, 61 | 759 / 802, 61 | 15,7 / 17,1, 1 |
| `/api/reunioes/1/resumo` | 391 / 452, 28 | 384 / 462, 28 | 15,7 / 24,0, 1 |
| `/api/reunioes/106/resumo` | 479 / 612, 33 | 435 / 481, 33 | 16,0 / 19,5, 1 |
| `/api/dashboard/1` (10 fotos) | 1.369 / 1.467, 96 | 1.361 / 1.541, 96 | 16,4 / 22,8, 2 |
| `/api/dashboard/1?dias=30` | 3.975 / 4.205, 272 | 3.703 / 4.038, 272 | 15,8 / 17,2, 2 |
| `/api/piaps` | 694 / 770, 45 | 662 / 730, 45 | 16,0 / 17,9, 1 |
| `/api/escalonamentos` | 290 / 358, 20 | 279 / 298, 20 | 15,9 / 17,7, 1 |

(As demais variações de filtro, na tabela do README de `docs/desempenho/`, seguem o mesmo padrão.) O piso de ~16 ms da API nova é do cliente e do sistema: o `/health` também dá 16 ms; o `tempo_ms` informado pela API é de 3 a 8 ms nessas rotas.

**Concorrência** (erros / tempo até a última resposta em ms / p95 em ms / respostas por segundo):

| Cenário | Legado original | Legado + índices | API nova |
|---|---|---|---|
| painel × 10 | 0 / 5.891 / 5.889 / 1,7 | 0 / 5.443 / 5.441 / 1,8 | 0 / 74 / 73 / 135,5 |
| painel × 50 | 0 / 25.742 / 24.421 / 1,9 | 0 / 24.133 / 22.734 / 2,1 | 0 / 111 / 106 / 451,0 |
| painel × 150 | 0 / 74.035 / 73.695 / 2,0 | 0 / 72.563 / 71.114 / 2,1 | 0 / 386 / 357 / 389,0 |
| lista de reuniões × 50 | 0 / 14.839 / 14.812 / 3,4 | 0 / 12.941 / 12.865 / 3,9 | 0 / 63 / 60 / 800,3 |
| lista de reuniões × 150 | 0 / 42.287 / 42.157 / 3,5 | 0 / 43.541 / 43.399 / 3,4 | 0 / 210 / 190 / 713,5 |

**O que os números mostram.**
- Os índices, sozinhos, mudam pouco o legado: de 0% a 11% na mediana sequencial e de 0% a 10% na carga (diferença dentro da variação entre execuções, de cerca de 10%). O legado gasta o tempo abrindo uma conexão por consulta (auditoria, seção 3), e o banco, mesmo sem índices, responde cada consulta em poucos milissegundos nesta massa.
- Quase todo o ganho vem de pool de conexões e do fim do N+1: de 20–272 consultas para 1–2 por rota, e de 280–3.975 ms para ~16 ms vistos pelo cliente (3 a 8 ms medidos pela API).
- Capacidade: o legado atende cerca de 2 painéis por segundo e 3,5 listas de reuniões por segundo, nos dois cenários de banco, e a fila cresce em linha reta com o número de pessoas (150 painéis: 74 s para a última). A API nova atende 389 a 451 painéis por segundo e 714 a 800 listas por segundo, e a última das 150 respostas chega em 0,2 a 0,4 s: cerca de 200 vezes mais telas por segundo.
- Os índices continuam necessários para o crescimento da base (D15 mostra as varreduras de tabela inteira que eles evitam); nesta massa, o efeito aparece no `EXPLAIN`, não no tempo de ponta a ponta.
- O legado também tem um modo de falha que o tempo não mostra: uma carga de 150 painéis abre ~14.400 conexões e esgota as portas do Windows (~8.000 sockets em `TIME_WAIT`); na primeira tentativa, sem pausa entre as cargas, as requisições seguintes falharam com "Failed to connect to 127.0.0.1:55432". O script agora espera as portas liberarem antes de cada carga, e a execução final ficou sem erros.
- Um efeito colateral dos índices: o legado não ordena os comentários do resumo nem os do plano, e com os índices no banco passa a devolvê-los em outra ordem. O gabarito foi gravado antes dos índices e bate com a API nova, que ordena de forma explícita (D15). Não afeta o desempenho.

**Consequência.** A meta do plano (um número fixo de consultas e capacidade sem fila nas cargas da auditoria) está cumprida e medida; o resultado pode ser refeito com `npm run desempenho`.

---

## D17. Interface

**Escolha de planta.** A API não tem rota que liste plantas e não criamos uma. O seletor usa os ids 1 a 12 (as plantas do cadastro); o nome só aparece depois da resposta, vindo de `planta_nome` (reuniões) ou `planta` (painel). Se o cadastro crescer, a lista de plantas passa a ser uma rota da API e o seletor a consome.

**Filtros na URL.** Planta, nível, turno, status, top3, níveis de origem/destino e quantidade de fotos ficam na query string. Recarregar ou colar o link mantém a tela. Filtro vazio não vai para a API.

**Painel.** O seletor diz "Quantidade de fotos (não é número de dias)", porque o `dias` da API conta fotos (D6). O agrupamento por dia (D3) é a função pura `agruparFotosPorDia`: não reordena, e a ordem dos dias e das fotos é a da API (mais recente primeiro). Os indicadores detalhados (D4) dependem só da planta e do dia, então são iguais em todas as fotos do mesmo dia; a API os repete em cada foto para manter o contrato, e a tela mostra a tabela uma vez por dia, com as fotos (Delay, Speed Loss, Waste, OEE e tendência) abaixo. Status vindos do banco sem acento ("CONCLUIDA", "NAO_INICIADO") são exibidos com acento.

**Semáforo.** O componente só desenha o valor de `semaforo` que a API devolve (D2); o front não compara valor com meta. Cor, forma (círculo, triângulo, quadrado) e texto aparecem juntos, para não depender só da cor.

**Datas e números sem fuso.** As datas da API são texto sem fuso. A tela formata por texto (`2026-12-31` vira `31/12/2026`) e nunca usa `new Date()`, que interpretaria a data como UTC e mostraria o dia anterior no Brasil. Números usam `Intl.NumberFormat('pt-BR')` com até 2 casas, e a unidade vem da API.

**Erros.** O cliente HTTP transforma qualquer resposta de erro em `ErroDaApi`, com o status e o corpo `{erro}`. A tela mostra a mensagem real do servidor, o `id_requisicao` quando existe e o botão "Tentar de novo". Só falha de rede tenta sozinha uma vez; erro respondido pelo servidor não é repetido sem o usuário pedir.

**Sem paginação.** As listas mostram o que a API devolve (no máximo 12 reuniões, 12 PIAPs e 15 escalonamentos por consulta, sem paginação no contrato) e a tela avisa isso. A decisão de paginar está na D18.

**Sem CORS.** O cliente usa caminhos relativos. Em desenvolvimento, o Vite encaminha `/api` e `/health` para a API (`API_URL`, padrão `http://localhost:3000`); em produção, o servidor web faz o mesmo papel (D12).

---

## D18. Paginação e código morto do legado

**Paginação: não adicionada.** Os limites do legado (12 reuniões, 12 PIAPs, 15 escalonamentos e o padrão de 10 fotos no painel) fazem parte do contrato (D1), e paginar seria uma extensão de contrato que nenhum consumidor pede. As telas avisam o limite (D17).

**Código morto do legado: não reproduzido.** O legado calcula e nunca devolve a prioridade P0 a P3, a saúde operacional, os alertas, o desvio de duração, o tipo de escalonamento e a cadeia completa de escalonamentos. Como nada disso aparece em resposta alguma, a API nova não os calcula (auditoria, seção 6).
