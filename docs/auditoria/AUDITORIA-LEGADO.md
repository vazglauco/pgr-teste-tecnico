# Auditoria do legado — CR Digital

Este documento conta o que descobri sobre o sistema atual antes de escrever uma linha da aplicação nova: o que ele faz, por que é lento, onde está errado e o que tudo isso muda no plano.

Para chegar aqui, li o código inteiro do legado, subi o ambiente oficial (Postgres do `docker-compose`, massa de dados padrão) e coloquei o legado para rodar. **Todos os números abaixo foram medidos**, não estimados. Os scripts para refazer as medições estão no Anexo D.

---

## Em uma página

O legado é uma API que só **lê** dados. Ela responde 6 perguntas sobre as reuniões de rotina das fábricas. As respostas estão quase sempre certas. O problema é **quanto custa** chegar nelas:

- Abrir a lista de 12 reuniões leva **~1 segundo** e faz **61 consultas** ao banco.
- O painel de indicadores de uma fábrica leva **~1,7 segundo** e faz **96 consultas**. Pedindo 30 dias, são **272 consultas e quase 5 segundos**.
- Desse tempo, **só 14% a 22% é o banco trabalhando**. O resto é o legado abrindo e fechando uma conexão nova para cada consulta.
- Com 150 pessoas abrindo a mesma tela ao mesmo tempo, nada quebra, mas a última pessoa espera **47 segundos**.

E há erros de regra que o usuário enxerga:

- A **mesma medição** de eficiência aparece **verde numa tela e amarela na outra**. Isso acontece com 28% das medições de OEE.
- O painel "dos últimos 10 dias" mostra, na prática, **3 dias repetidos**, e em alguns deles **o OEE nem aparece**.

A conclusão é que o problema está no **jeito de consultar**, não no tamanho da base (que é modesta, ~430 mil linhas). A aplicação nova precisa responder o mesmo com 1 a 3 consultas por tela e corrigir as regras.

---

## 1. Que sistema é esse

Uma empresa tem 12 fábricas. Todo dia, em cada uma delas, as equipes fazem **reuniões curtas e padronizadas** de acompanhamento. Existem 5 níveis de reunião, do chão de fábrica (N1) à diretoria (N5).

Toda reunião segue o mesmo roteiro:

1. **Presença:** quem veio, quem faltou e o papel de cada um (facilitador, secretário…).
2. **Pauta fixa de 6 temas** (Segurança, Qualidade, Entrega, Custo, Gente, Meio Ambiente), com o tempo gasto em cada um cronometrado.
3. **Quatro números da produção**, cada um com uma cor de alerta:

   | Número | O que mede | Bom quando | Verde | Amarelo | Vermelho |
   |---|---|---|---|---|---|
   | Delay | linha parada | baixo | até 4% | até 8% | acima de 8% |
   | Speed Loss | linha lenta | baixo | até 5% | até 10% | acima de 10% |
   | Waste | material desperdiçado | baixo | até 2,5% | até 5% | acima de 5% |
   | OEE | eficiência geral | **alto** | 85% ou mais | 75% ou mais | abaixo de 75% |

   Quando o sensor falha, o gestor digita o valor na mão (**override**). O sistema guarda os dois valores, mas usa o digitado para decidir a cor.
4. **Problemas do turno (PIAP):** o que aconteceu, o impacto e o que foi feito na hora. Alguns são marcados como prioridade (top 3), como "ir ver no local" ou como pedido de ajuda a outra área.
5. **Escalonamento:** um problema que a equipe não resolve **sobe** para a reunião do nível de cima. Cada subida aponta para a anterior, formando uma trilha (N1 → N2 → N3…).
6. **Planos de ação:** tarefas com dono, prazo, status e cor de prazo.
7. **Comentários**, que podem estar em uma reunião, em um problema ou em um plano.

Existe ainda uma "foto do dia" com os 4 números de cada fábrica, usada no painel (`dashboard_snapshot`).

O banco tem 20 mil reuniões, 64 mil medições, 8 mil problemas, 13 mil escalonamentos e 25 mil comentários.

---

## 2. O que o legado faz

São 6 perguntas, uma por endereço:

| Pergunta | Endereço |
|---|---|
| O sistema está de pé? | `GET /health` |
| Quais reuniões aconteceram? (filtra por fábrica, nível e turno) | `GET /api/reunioes` |
| Conte tudo sobre a reunião X | `GET /api/reunioes/:id/resumo` |
| Como estão os números da fábrica X? | `GET /api/dashboard/:plantaId` |
| Quais problemas foram registrados? (filtra por status e top 3) | `GET /api/piaps` |
| Quais problemas subiram de nível, e por onde? | `GET /api/escalonamentos` |

Ele **não cadastra nada**. Tudo é consulta.

Por dentro, é um programa C# (.NET 8) de 4 arquivos. Ele não usa o framework web padrão do .NET (ASP.NET): usa um servidor HTTP de baixo nível e decide a rota com uma sequência de `if`. Cada arquivo tem o seu próprio código para falar com o banco, e as consultas são montadas juntando pedaços de texto.

---

## 3. Por que é lento: o que acontece quando alguém abre uma tela

Vamos acompanhar a tela mais simples, a **lista de reuniões**.

O legado:

1. pede ao banco as 12 primeiras reuniões;
2. para a reunião 1, **volta ao banco** para buscar o nome da fábrica;
3. **volta de novo** para buscar a presença;
4. **volta de novo** para os problemas, **de novo** para os planos e **de novo** para os temas da pauta;
5. repete os passos 2 a 4 para as reuniões 2, 3… até a 12.

São **1 + 12 × 5 = 61 idas ao banco**. É como ir ao supermercado 61 vezes para comprar 61 itens, quando dava para ir uma vez com a lista na mão. Esse padrão tem nome, **N+1**, e aparece em todas as telas.

Fica pior por um detalhe: **a cada ida, o legado abre uma conexão nova com o banco e a fecha no fim** (o reaproveitamento de conexões, o *pool*, está desligado de propósito, `Program.cs:81`). Abrir uma conexão é caro: o banco precisa aceitar a conexão e autenticar o usuário. Medimos **~16 ms por conexão**, sendo ~6 ms só de autenticação.

A conta fecha: **61 conexões × ~16 ms ≈ 1 segundo**, exatamente o tempo que a tela leva. Ligando o log do Postgres, vimos o banco **trabalhando de fato só 160 ms** desses ~1.180 ms.

### O custo de cada tela

Medido com 20 chamadas seguidas por rota (mediana e pior caso entre as 95% mais rápidas):

| Tela | Consultas ao banco | Tempo típico | Tempo (p95) | Parcela em que o banco trabalha |
|---|---|---|---|---|
| Lista de reuniões | **61** | 965 ms | 1.065 ms | 14% |
| Resumo de uma reunião | 28 a 33 | 438 a 567 ms | 647 ms | 22% |
| Painel da fábrica (10 dias) | **96** | 1.694 ms | 1.962 ms | 20% |
| Painel da fábrica (30 dias) | **272** | 4.725 ms | 5.315 ms | — |
| Lista de problemas | 45 | 805 ms | 852 ms | 22% |
| Trilha de escalonamentos | 20 a 28 | 347 ms | 498 ms | 15% |
| Respostas de erro (400/404) | 0 a 1 | 12 a 26 ms | 34 ms | — |

A tabela mediu URLs específicas. Outras URLs da mesma rota variam: de 24 a 33 consultas no resumo e de 16 a 29 em escalonamentos.

Três observações:

- **O painel é a pior tela.** Para cada "foto do dia", ele busca as medições daquele dia e, para cada medição, busca a meta separadamente. Em 10 fotos, são até 80 buscas de meta.
- **Há consultas inúteis.** O painel conta problemas abertos de 3 dias para gravar um alerta numa memória que ninguém lê. O resumo busca metas pelo mesmo motivo.
- **O número de consultas muda conforme o histórico.** A trilha de escalonamentos faz 28 consultas se for a primeira tela aberta desde que o legado subiu, e 20 se outra tela já tiver guardado os nomes das fábricas num cache global. O desempenho de uma tela depende de quais telas foram abertas antes.

### E os índices?

O banco **só tem índices nas chaves primárias**. Toda busca do tipo "os problemas da reunião X" ou "os comentários do problema Y" lê a tabela inteira:

- buscar os problemas da reunião 1 lê os **8.000** problemas para achar zero;
- buscar as medições da fábrica 1 num dia descarta **29.002** linhas;
- buscar os comentários de um problema descarta **24.998** linhas.

Hoje cada uma dessas leituras leva 1 a 3 ms, porque a base é pequena. O custo cresce junto com a base, e multiplicado por 96 consultas numa tela vira problema rápido.

---

## 4. E com muita gente usando ao mesmo tempo?

Disparamos várias requisições simultâneas:

| Cenário | Deu erro? | Tempo até a última resposta | Espera típica |
|---|---|---|---|
| 10 pessoas no painel | não | 6 s | 4,4 s |
| 50 pessoas no painel | não | 27 s | 14,6 s |
| 50 pessoas na lista de reuniões | não | 17 s | 11,9 s |
| 150 pessoas na lista de reuniões | não | 47 s | 25 s |

A expectativa era o legado quebrar por falta de conexões (o Postgres aceita 100). **Isso não aconteceu.** O .NET segura as requisições numa fila e vai liberando aos poucos. O resultado é uma fila: a capacidade fica em **~3 telas por segundo**, e quem chega por último espera quase um minuto.

Em fábrica isso é concreto: no começo de um turno, várias equipes abrem o painel ao mesmo tempo para a reunião.

---

## 5. O que está errado (o usuário vê)

### 5.1 A mesma medição tem duas cores

A medição **1540** é um OEE de **80,25%** da fábrica 1 no dia 30/12/2026.

- No **resumo da reunião 1540**, ela aparece **VERDE**.
- No **painel da fábrica 1**, ela aparece **AMARELA**.

Pela regra (verde a partir de 85%, amarelo a partir de 75%), o certo é **amarelo**. O motivo: cada tela tem o seu próprio cálculo de cor, e o do resumo está errado para o OEE. A condição de amarelo nunca é verdadeira, então tudo entre 75% e 85% sai verde (`GerenciadorCrDigital.cs:691`, comparado com `MotorIndicadoresLegado.cs:466`).

**Afeta 4.550 das 16.000 medições de OEE (28%).**

### 5.2 O painel "dos últimos 10 dias" mostra 3 dias, repetidos

O painel da fábrica 1 promete as 10 fotos mais recentes. Elas são:

> 31/12 · 31/12 · 31/12 · 30/12 · 30/12 · 30/12 · 30/12 · 29/12 · 29/12 · 29/12

Na base existem várias "fotos" para o mesmo dia e fábrica (2.825 dos 3.487 pares dia-fábrica têm mais de uma), e o legado mostra todas. Cada foto corresponde a uma reunião: a foto 1540 tem a mesma fábrica e a mesma data da reunião 1540, e isso vale para as 12.000 fotos. Um dia com 4 reuniões tem 4 fotos. Exibidas em lista corrida, sem agrupamento por dia, elas fazem quem olha o painel achar que vê 10 dias, quando vê 3.

### 5.3 Cada dia mostra 8 medições quaisquer, e às vezes um indicador some

Num dia, uma fábrica tem tipicamente 17 medições (de 3 a 51; 90% dos dias têm até 29), vindas de várias reuniões. O painel mostra **as 8 primeiras que o banco devolver**, sem nenhum critério (`MotorIndicadoresLegado.cs:248`).

Na prática:
- em **80% dos dias** (2.982 de 3.752 pares dia-fábrica) há mais de 8 medições, e as 8 exibidas são as que estiverem primeiro no disco, sem relação com reunião, indicador ou horário;
- em **81 dias (2,2%)**, um indicador medido no dia não aparece em nenhuma foto; em 18 deles, é o OEE. Exemplo: na fábrica 1, em 14/10/2026, houve medições dos 4 indicadores, mas o painel mostra só Delay, Waste e OEE: o Speed Loss some;
- a medição 1540 aparece **4 vezes** (uma em cada foto do dia 30/12).

A ordem "do disco" foi simulada no banco e reproduz exatamente as medições que o legado devolveu para 29, 30 e 31/12 na fábrica 1. Ela também pode mudar sozinha: basta um `VACUUM` ou um índice novo para o banco devolver outras 8.

### 5.4 A meta exibida é ambígua

Para a mesma fábrica, indicador e dia, a base costuma ter várias metas, de tipos diferentes (diária, mensal, trimestral, anual). O legado pega **uma qualquer** (`LIMIT 1` sem ordem, `MotorIndicadoresLegado.cs:291`). O campo "tipo de período" que aparece no painel é, portanto, sorte. Acontece em **9.100 das 10.568** combinações.

### 5.5 Erros menores

- O parâmetro `dias` do painel **não é dias**: é quantas fotos mostrar (de 1 a 30; fora disso, volta para 10 sem avisar).
- O resumo de reunião **não devolve a meta** dos indicadores, embora a especificação (`docs/use-cases.md` §3.6) diga que devolve.
- Os comentários do resumo saem sem ordem definida. Nos problemas, "os 5 mais recentes" empatam, porque todos têm o mesmo horário (12:30).
- Existe uma checagem de "contingência" que **nunca dispara**: o texto procurado está sem acento e o dado tem acento (0 de 5.027 overrides).

---

## 6. O que está errado (o usuário não vê, mas o time sente)

São os problemas que tornam o código difícil de manter e arriscado de mexer.

**Metade do código não serve para a resposta.** O legado calcula várias coisas que **nunca chegam ao usuário**:
- se a reunião durou mais ou menos que o esperado;
- a prioridade de cada problema (P0 a P3);
- uma "saúde operacional" da fábrica;
- o tipo de cada subida de nível.

Tudo isso é gravado em variáveis globais que nada lê. Parece regra de negócio, mas é código morto. Junto com ele vêm consultas extras, memória ocupada e risco.

**Memória compartilhada sem cuidado.** São cerca de 20 dicionários e listas globais, modificados por várias requisições ao mesmo tempo, alguns sem trava (`ProcessadorOcorrenciasRotina.cs:471`). Isso pode corromper os dados ou derrubar uma requisição de vez em quando. Esses dicionários também crescem conforme a base é consultada e nunca são limpos.

**Erros escondidos.** Muitos blocos `catch {}` vazios e uma opção chamada `SilenciarErrosSecundarios`. Se uma parte da consulta falha, a tela vem incompleta e ninguém fica sabendo.

**Código triplicado.** Três funções diferentes para executar SQL e três conjuntos de conversores, quase idênticos, um em cada arquivo.

**Impossível de testar.** As classes dependem umas das outras em círculo, cada uma abre a sua conexão, e não existe nenhum teste.

**Segurança e operação:**
- **Consultas montadas juntando texto.** Hoje, a validação dos parâmetros impede ataques (SQL injection), mas basta alguém adicionar um filtro sem validação para abrir uma brecha.
- **Mensagem de erro interna exposta ao cliente** nas respostas 500 (`Program.cs:387`).
- **O `/health` responde 500** quando o banco cai. Para monitoramento, o código correto é **503** (serviço indisponível).
- **Os "logs" ficam só em listas na memória.** Nada é gravado em lugar nenhum.
- **O resumo expõe o e-mail dos participantes.** Está no contrato, mas é dado pessoal e merece registro.

---

## 7. O que a aplicação nova precisa manter igual

Quem consome a API hoje depende do formato das respostas, então a regra é **mudar o motor, não a carroceria**:

- **mesmos endereços e mesmos filtros**, inclusive os que não estão documentados (`turno`, `dias`, `status`, `top3`, `nivelOrigem`, `nivelDestino`);
- **mesmos nomes de campos** (com `_`, por exemplo `data_reuniao`) e **mesmos formatos de data** (`2026-02-13` e `2026-02-13 15:00:00`);
- **mesmos limites por página** (12 reuniões, 12 problemas, 15 escalonamentos, 10 fotos no painel);
- **mesmas respostas de erro** (400 para parâmetro inválido, 404 para o que não existe, 405 para métodos além de GET);
- os campos `tempo_ms` e `consultas_sql`, que o legado devolve. Eles vão servir para mostrar a melhora lado a lado.

O detalhe completo, rota por rota, está no Anexo A. As respostas reais do legado estão salvas em `baseline/respostas/` e servem de gabarito para os testes da aplicação nova.

---

## 8. O que isso muda no plano

**O que a aplicação nova precisa fazer:**

1. **Uma ida ao banco por tela**, ou pouquíssimas, trazendo tudo junto em vez de item por item.
2. **Reaproveitar conexões** (pool). Sozinho, isso já deve cortar a maior parte do tempo.
3. **Criar índices** para as buscas que hoje leem tabelas inteiras, **sem alterar as colunas** existentes.
4. **Uma regra de cor só**, usada por todas as telas e coberta por testes.
5. **Critérios explícitos** onde o legado escolhe "qualquer um": quais medições o painel mostra e qual meta usar.
6. **Não reproduzir o código morto.** O que não chega ao usuário não volta, e isso fica justificado no documento de decisões.
7. **Consultas com parâmetros** (nunca juntando texto), erros sem detalhes internos e logs de verdade.
8. **Testes:** unitários para cada regra, e de integração comparando cada rota com o gabarito salvo do legado.
9. **Tela** (perfil fullstack) para as 6 consultas.

**As decisões tomadas a partir desta auditoria** estão no [DECISOES.md](../../DECISOES.md):

- **Contrato (D1):** o formato das respostas não muda; os valores errados são corrigidos e documentados.
- **Cor (D2):** uma regra de semáforo só, usada por todas as telas.
- **Painel (D3 e D4):** as fotos do mesmo dia são agrupadas na tela, e cada foto mostra no máximo uma medição por indicador.
- **Meta (D5):** vale a diária; na falta dela, a do período mais curto.
- **Parâmetro `dias` (D6):** mantém o significado do legado.

---

## Anexo A — Contrato detalhado por rota

Convenções: JSON com nomes em `snake_case`. Acentos saem escapados (`"Síntese"`), o que é equivalente para qualquer leitor de JSON. Barra final aceita. Datas no formato `yyyy-MM-dd` e data-hora no formato `yyyy-MM-dd HH:mm:ss`, sem fuso. Métodos além de GET → `405 {erro, metodo_recebido}`. Rota inexistente → `404 {erro, caminho}`. Erro inesperado → `500 {erro, detalhe}`.

**`GET /health`**
- Banco OK: `200 {status:"ok", servico:"cr-digital-legado", banco:"postgres", ultimaRequisicaoEm, consultasAcumuladas}`.
- Banco fora: `500 {status:"erro", servico, banco:"offline", detalhe}`.

**`GET /api/reunioes`**
- Filtros:
  - `plantaId`: só dígitos, senão 400;
  - `nivel`: N1–N5, sem diferenciar maiúsculas, senão 400;
  - `turno`: A ou MANHA = início das 6h às 14h; B ou TARDE = 14h às 22h; C ou NOITE = 22h às 6h. Valor inválido é ignorado.
- Ordenação por `id`; 12 itens; `total` é o tamanho da página.
- Resposta: `{total, tempo_ms, consultas_sql, itens}`. Cada item tem `id, planta_id, planta_nome ("Nome (CÓDIGO)"), nivel, data_reuniao, dia_semana, inicio, fim, status, campo_timer_segundos, resumo_texto, total_participantes, total_presentes, total_piaps, total_planos_abertos`.
- "Plano aberto" = não concluído e status diferente de `CONCLUIDO` e `CANCELADO`.

**`GET /api/reunioes/:id/resumo`**
- Erros: id não numérico → `400 {erro:"ID de reunião inválido"}`; reunião inexistente → `404 {erro:"Reunião não encontrada"}`.
- Resposta: `{tempo_ms, consultas_sql, reuniao, tempo_total_pilares_segundos, participantes, pilares, indicadores, planos_acao, piaps, comentarios}`.
- Conteúdo de cada parte:
  - `reuniao` inclui `planta {nome, codigo}`;
  - `participantes`: `pessoa_id, nome, email, cargo, presente, papel`;
  - `pilares`: `pilar_id, descricao, ordem, timer_segundos, observacao`;
  - `indicadores`: `id, indicador_id, nome, unidade, periodo, real, acumulado, override_valor, valor_efetivo, origem, semaforo`;
  - `planos_acao`: `id, dono {id, nome, cargo}, descricao, prazo, status, semaforo, concluido, comentarios [{texto, criado_em}]`;
  - `piaps`: `id, criado_por_id, problema, impacto, acao_imediata, top3, go_and_see, suporte_solicitado, status, criado_em, escalonamentos [{id, nivel_origem, nivel_destino, campo_escalonado_id, motivo}]`;
  - `comentarios`: `id, autor, texto, criado_em`.

**`GET /api/dashboard/:plantaId`**
- Erros: id não numérico → 400; fábrica inexistente → `404 {erro:"Planta não encontrada"}`.
- `dias` = quantidade de fotos (1–30; fora disso, 10).
- Ordenação: data decrescente, depois id decrescente.
- Resposta: `{planta {id, nome, codigo}, tempo_ms, consultas_sql, snapshots}`.
  - Cada snapshot: `id, planta_id, periodo, delay, speed_loss, waste, oee, tendencia, recalculado, kpis`.
  - Cada kpi: `medicao_id, indicador_id, nome, unidade, real, acumulado, override_valor, valor_efetivo, meta, tipo_periodo, origem, semaforo`.
- `tendencia` vem do JSON da foto (`tendencia`, depois `trend`, senão `ESTAVEL`).
- Meta: valor de `meta_indicador`; se não existir ou não for número, usa a meta padrão do indicador.

**`GET /api/piaps`**
- Filtros: `status` (letras, números e `_`, senão 400) e `top3` (true/1/sim ou false/0/nao; outro valor é ignorado).
- Ordenação por `id`; 12 itens.
- Cada item: `id, planta_id, reuniao_id, criado_por {id, nome, cargo}, problema, impacto, acao_imediata, top3, go_and_see, suporte_solicitado, status, criado_em, escalonamentos [{…, criado_em}], comentarios`. Os comentários são os 5 mais recentes, cada um com `id, autor, texto, criado_em`.

**`GET /api/escalonamentos`**
- Filtros: `nivelOrigem` e `nivelDestino` (N1–N5, senão 400).
- Ordenação por `id`; 15 itens.
- Cada item: `id, piap_id, nivel_origem, nivel_destino, campo_escalonado_id, escalonamento_anterior {id, nivel_origem, nivel_destino}, motivo, criado_em, piap_resumo {problema, status, planta_id}`.

**Inconsistências do contrato a preservar:**
- nos escalonamentos, `criado_em` aparece em `/api/piaps` mas não no resumo;
- o autor é `criado_por` (objeto) em `/api/piaps` e `criado_por_id` (número) no resumo.

---

## Anexo B — Achados com evidência

| # | Achado | Gravidade | Onde | Medida |
|---|---|---|---|---|
| 1 | Conexão nova por consulta (pool desligado) | Alta | `Program.cs:81` | ~80% do tempo de cada tela |
| 2 | N+1 em todas as rotas | Alta | loops em `GerenciadorCrDigital.cs:183, 538, 607, 653, 773`; `MotorIndicadoresLegado.cs:181, 253`; `ProcessadorOcorrenciasRotina.cs:226, 307, 443` | 20 a 272 consultas por tela |
| 3 | Sem índices além das chaves primárias | Alta | `sql/schema.sql` | leitura completa de 8 mil a 29 mil linhas por busca |
| 4 | Semáforo do OEE diverge entre resumo e painel | Alta | `GerenciadorCrDigital.cs:691` × `MotorIndicadoresLegado.cs:466` | 4.550 de 16.000 medições |
| 5 | Painel mostra 8 medições sem critério | Alta | `MotorIndicadoresLegado.cs:248` | 80% dos dias com escolha arbitrária; 2,2% com indicador sumido |
| 6 | Várias fotos do mesmo dia no painel | Média | dados + `MotorIndicadoresLegado.cs:167` | 10 fotos = 3 dias na fábrica 1 |
| 7 | Meta escolhida sem critério | Média | `MotorIndicadoresLegado.cs:291` | 9.100 de 10.568 combinações |
| 8 | Fila sob concorrência | Média | `Program.cs:245` + item 1 | 150 simultâneas → 47 s |
| 9 | Consultas cujo resultado é descartado | Média | `MotorIndicadoresLegado.cs:384`; `GerenciadorCrDigital.cs:722` | até 3 consultas a mais no painel |
| 10 | Regras calculadas e descartadas (código morto) | Média | `GerenciadorCrDigital.cs:341–382`; `ProcessadorOcorrenciasRotina.cs:338`; `MotorIndicadoresLegado.cs:423` | — |
| 11 | Estado global sem trava e sem limpeza | Média | `Program.cs:12–43`; `ProcessadorOcorrenciasRotina.cs:471` | — |
| 12 | Número de consultas depende do histórico (cache global) | Baixa | `ProcessadorOcorrenciasRotina.cs:471` | 28 × 20 consultas na mesma rota |
| 13 | Erros engolidos | Média | `catch {}` nas 3 classes | — |
| 14 | SQL montado juntando texto | Média | todas as consultas | — |
| 15 | Detalhe interno exposto no erro 500 | Média | `Program.cs:387` | — |
| 16 | `/health` com 500 em vez de 503 | Baixa | `Program.cs:437` | — |
| 17 | Resumo sem meta (diverge da especificação) | Baixa | `GerenciadorCrDigital.cs:747` | — |
| 18 | `dias` não é dias | Baixa | `MotorIndicadoresLegado.cs:135` | — |
| 19 | Ordem instável de comentários | Baixa | `GerenciadorCrDigital.cs:863`; `ProcessadorOcorrenciasRotina.cs:302` | — |
| 20 | Checagem de contingência nunca dispara | Baixa | `MotorIndicadoresLegado.cs:508` | 0 de 5.027 |
| 21 | Código de acesso ao banco triplicado, sem testes | Baixa | os 3 arquivos | — |
| 22 | E-mail de participantes exposto | Baixa | `GerenciadorCrDigital.cs:588` | — |

---

## Anexo C — O que existe na documentação e não existe no código

| Tema | Documentação | Código |
|---|---|---|
| Meta dos indicadores no resumo | prometida (`use-cases.md` §3.6) | não devolve |
| Acumulados diário/mensal/trimestral/anual e recálculo de períodos | descritos (§2.2) | existe só uma função de cálculo, que nenhuma rota usa |
| Encerramento que "volta" ao registro de origem do escalonamento | descrito (§2.4) | não existe (a API só lê) |
| Filtros `nivel`, `turno`, `dias`, `status`, `top3`, `nivelOrigem`, `nivelDestino` | só `nivel` aparece, e só no README | todos implementados |

---

## Anexo D — Como refazer as medições

Pré-requisitos: Docker Desktop, .NET 8 SDK e Node 20+.

```powershell
$env:PGR_DB_PORT = "55432"; powershell -ExecutionPolicy Bypass -File .\scripts\carga.ps1
```
```powershell
dotnet run --project .\legado
```
Em outro terminal:
```powershell
node .\docs\auditoria\baseline\medir-baseline.mjs http://localhost:3300 20
```

| Arquivo | O que tem |
|---|---|
| `baseline/baseline.json` | tempos, consultas e concorrência de cada rota |
| `baseline/respostas/*.json` | resposta real do legado para cada rota e cada caso de erro (gabarito de contrato) |
| `baseline/medicoes-complementares.md` | tempo de SQL × tempo total, teste com 150 simultâneas, planos de execução e o exemplo da medição 1540 |
| `medir-consultas-legado.mjs` | simulação, a partir dos CSVs, de quantas consultas cada rota faz. Bateu com a medição real em todas as rotas; nos escalonamentos, o valor simulado (28) é o da primeira chamada, antes de o cache global de nomes de fábrica ser preenchido |

As medições foram feitas em 08/12/2026, num notebook Windows 11 com Docker Desktop. Os tempos absolutos variam de máquina para máquina. As proporções (consultas por tela, parcela do banco no tempo total) não variam.
