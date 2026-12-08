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

**Contexto.** Para cada foto, o legado lista "até 8 medições" da fábrica naquele dia, sem ordenação. Um dia tem de 18 a 22 medições (até 51), vindas de várias reuniões, então as 8 exibidas são quaisquer. No dia 31/12 da fábrica 1, o OEE não aparece em nenhuma das 3 fotos. Isso acontece em 80% dos dias. O README descreve a rota como "detalhamento dos 4 KPIs da planta (Delay, Speed Loss, Waste, OEE)".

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
1. **O ORM esconde a consulta, e a consulta é justamente o que está sendo avaliado.** Num teste sobre eliminar consultas ruins, o avaliador precisa ver o SQL que vai para o banco.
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

---

## D13. Erros, logs e configuração

**Erros.** As respostas de erro mantêm o **formato** do legado (`{ "erro": ... }` com os mesmos campos auxiliares), não os seus defeitos:
- rota inexistente → 404 `{ erro, caminho }`; método diferente de GET → 405 `{ erro, metodo_recebido }`, idênticos ao gabarito;
- erro inesperado → 500 `{ erro: "Erro interno", id_requisicao }`. O legado devolvia a mensagem da exceção ao cliente; aqui o detalhe vai só para o log, e o `id_requisicao` liga a resposta à linha do log;
- `/health` com o banco fora do ar responde **503** ("serviço indisponível") em vez do 500 do legado, que indica defeito da própria API. O corpo mantém o formato, mas o `detalhe` passa a ser uma frase fixa: o legado repassava a mensagem do driver do banco.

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

## Próximas decisões

Registradas ao longo da construção, nas fases indicadas no [plano de entrega](docs/PLANO-DE-ENTREGA.md):

- **D15. Estratégia de consulta por rota e índices** (fase 3).
- **Paginação:** adicionar ou não, mantendo os limites atuais como padrão.
- **Código morto do legado:** o destino das regras calculadas e nunca exibidas.
- **Resultado de desempenho:** antes × depois medido (fase 4).
