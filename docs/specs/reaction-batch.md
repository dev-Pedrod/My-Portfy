# Reações em lote — #787

## Problema

Reagir hoje é um endpoint unitário por gesto (`PUT`/`DELETE
/posts/{id}/reactions/me` e o equivalente de comentário): o front
espera o retorno do back para liberar o próximo clique, descarta
cliques enquanto há reação em voo e, com o back frio, trocar de
reação em sequência vira uma espera por gesto. É o mesmo problema
que as visualizações resolveram com lote (#621) — com uma diferença
central: **view é evento (conjunto que só cresce); reação é estado**
(um tipo por pessoa/alvo, com troca e remoção).

## Decisão (João, 2026-12-25)

1. **Post e comentário no mesmo lote desde o início** (a proposta
   original deixava comentário para depois; ele ampliou).
2. **Fila só de reações** — salvar fica fora; seguir ganha lote
   próprio e separado, em outra issue.
3. **403 de e-mail não confirmado no lote**: o front reverte o item
   e dispara o aviso inline de confirmação (frente do front; ver
   "Erros" abaixo).
4. **Sem toast em interação de post** (só denúncia mantém) — frente
   do front; no back, o efeito é que o lote não devolve erro por
   item além do marcador de status.

Propostas completas: `my-portfy-reacoes-em-lote-proposta.md`
(arquitetura) e `my-portfy-reacoes-em-lote-proposta-front.md`
(front).

## Contrato

```
POST /posts/reactions/batch   (autenticado, e-mail confirmado)
{ "items": [
  { "target": "POST",    "id": "<publicId>", "type": "❤️", "at": 1766690000000 },
  { "target": "COMMENT", "id": "<publicId>", "type": null, "at": 1766690012000 }
] }
→ 200 { "results": [ <um item por alvo, na ordem do pedido> ] }
```

- `type: null` = sem reação (remoção); tipo presente = estado
  final desejado (cria ou troca). `at` é o instante do cliente em
  epoch millis; ausente, vale o instante do servidor.
- Item repetido para o mesmo alvo no mesmo lote: vale o de maior
  `at` (empate: o último) e a resposta traz um resultado só por
  alvo.
- Teto de **50 itens** por lote (acima: 422 `REACTION_BATCH_INVALID`).
- Sem a raiz `items` (ou com ela nula): 422 `REACTION_BATCH_INVALID`
  — divergência de contrato falha alto, nunca 200 vazio (#814: o
  front sempre enviou `items` e o back esperava `reactions`; o lote
  era descartado em silêncio).
- Item aplicado: `status: "APPLIED"` + o resumo autoritativo do
  alvo para quem reagiu (`reactionCount`, `reactedByMe`, `type` —
  o meu emoji atual, nulo quando não reagi — e `reactionSummary`,
  o resumo agrupado do alvo; #855).
- Item descartado: `status: "DISCARDED"` + `code`, sem derrubar o
  lote: `TARGET_NOT_FOUND` (inexistente, removido, ou oculto pela
  moderação para quem não é o autor), `INTERACTION_NOT_ALLOWED`
  (bloqueio em qualquer direção com o autor do post e, em
  comentário, também com o autor do comentário), `INVALID_REACTION_TYPE`,
  `INVALID_TARGET`, `INVALID_ITEM`, `EXPIRED` e `STALE`.
- Concorrência (#815): as travas dos alvos (`for update`, por id)
  são tomadas **antes** de ler o snapshot de reações e carimbos;
  lotes concorrentes da mesma conta sobre o mesmo alvo se
  serializam e quem espera relê o estado gravado — o diff nunca
  é calculado sobre um snapshot anterior à trava.
- Rate limit: bucket próprio por conta (`reactions-batch`, 60/min),
  no mesmo esquema do lote de impressões.

### Erros de chamada (não são por item)

- Sem autenticação: 401, como nas demais interações.
- E-mail não confirmado: **403 `EMAIL_NOT_CONFIRMED` para a chamada
  inteira**, via `ConfirmedUser`. A confirmação é propriedade de
  quem chama, não do item: não existe lote parcialmente confirmado. O front
  trata o 403 do lote revertendo os itens e disparando o aviso
  inline (decisão 3).

## Anti-ressurreição e validade

- Cada item carrega o instante do cliente (`at`). O servidor guarda
  o carimbo da última ação aplicada por (pessoa, alvo); item com
  `at` **mais velho ou igual** ao carimbo e estado desejado
  diferente do atual é ignorado (`STALE`) — último a agir vence,
  pelo relógio do ato, não pela ordem de chegada. Item cujo estado
  desejado já é o atual é aplicado como no-op mesmo com `at`
  antigo: é o que torna o reenvio do mesmo lote idempotente.
- **Validade de 24h**: item com `at` anterior a 24h é descartado
  (`EXPIRED`). Estado de ontem raramente representa a vontade de
  hoje, e o custo de descartar é visível e corrigível na próxima
  visita — diferente de ressuscitar uma reação removida.

### Modelagem do carimbo (decisão registrada)

A proposta original previa **sem migration**: o carimbo moraria na
linha da reação e, para a remoção, em `post_view`. A modelagem
provou que não fecha:

- a linha da reação **some na remoção** — é justamente o caso que
  precisa do carimbo;
- `post_view` não tem linha do **autor no próprio post** (ele pode
  reagir ao próprio post) e **não tem equivalente para
  comentário**, onde não existe linha de estado por
  (pessoa, comentário).

**Migration V53** — tabela própria `reaction_stamp`
(`user_id`, `target_kind` `POST|COMMENT`, `target_id`,
`acted_at`; PK nas três primeiras; FK só para `_user`, porque o
alvo é polimórfico e a linha órfã é inofensiva — o lote a ignora na
resolução). Entidade `ReactionStamp` espelha a tabela (schema de
teste create-drop + `validate` em produção), no padrão de
`PostView`. O carimbo só anda para a frente (insert se falta,
update se o novo `at` é maior).

## Aplicação: um passe em conjunto

Nada de laço item a item com save por item. Uma transação:

1. **Resolução e classificação** (3 consultas): posts e
   comentários pelos publicIds, bloqueios dos autores envolvidos
   em qualquer direção.
2. **Foto do estado atual**: minhas reações nos alvos (1 consulta
   por tipo de alvo, reusando `findMyReactions`) e os carimbos
   (1 consulta).
3. **Diff em memória** (≤50 itens): transição por alvo —
   sem→com, com→sem, troca de tipo, no-op — e filtro de `STALE`.
4. **Aplicação em conjunto** (`ReactionBatchRepository`, SQL
   nativo via `IN` + `CASE` parametrizado): trava das linhas dos
   posts/comentários em ordem de id (serializa os lotes
   concorrentes), insert das reações novas (`ON CONFLICT DO
NOTHING`), update das trocas de tipo, delete das remoções,
   deltas de `reaction_count` de post e de comentário (com a trava
   de não negativar).
5. **Escada e flags** no mesmo passe (`PostViewRepository.
applyReactionStates`, via `PostViewTracker`): garante as linhas
   de `post_view` das transições (quem interage, viu — com o bump
   de `view_count` das linhas criadas), delta de
   `engagement_score` de **+3/−3** lido do estado atual da flag
   `reacted` (troca de tipo: zero; `interacted` permanece
   histórico), exatamente a semântica do `markFlag`.
6. **Atividade** do perfil em conjunto (`recordReactions`/
   `removeReactions`): só transições de post.
7. **Carimbos** dos itens aplicados, em conjunto.
8. **Resumos** para a resposta (contadores e tipos presentes, 1
   consulta por par alvo/contagem e alvo/tipos).

Orçamento medido no teste de integração: **16 statements por lote,
de 2 ou de 10 itens** — o passe não depende do tamanho do lote. O
caminho de leitura (feed, contadores, quem reagiu) não muda.

Para comentários, o passe produz linha em `comment_reactions` e o
`reaction_count` do comentário. Comentário não tem escada, flag
nem notificação de reação.

## Notificações líquidas

Só a transição **sem → com que sobreviveu ao lote** publica
`PostReactedEvent` (1 por autor/ator/post, no commit, pelo listener
de sempre): reagiu e desfez dentro da janela nunca existiu no
servidor e nunca notifica. Troca de
tipo não renotifica; remoção não notifica.

## Remoção dos endpoints unitários (#789)

Na #787 os endpoints unitários (`PUT`/`DELETE`
`/posts/{id}/reactions/me` e o equivalente de comentário)
sobreviveram delegando a `ApplyReactionBatch.applyDesired`, com as
validações do contrato unitário. Com o front migrado para a fila
(#788), a #789 removeu o caminho unitário por completo — decisão
do João, 2026-12-25: o que foi substituído sai, endpoint e código:

- rotas removidas (respondem 404): `PUT`/`DELETE`
  `/posts/{id}/reactions/me` e
  `PUT`/`DELETE /posts/{id}/comments/{commentId}/reactions/me`;
- back: saíram `CommentReactions`, `ReactionSupport`,
  `ReactionRequest`, `ReactionResponse`, `CommentReactionResponse`,
  os métodos de escrita de `PostReactionService` (fica a leitura de
  quem reagiu) e o `applyDesired` do `ApplyReactionBatch` — o passe
  do lote é o único caminho de escrita, sem atalho autoritativo;
- rate limit: as formas `reactions/me` saíram do bucket de
  conteúdo do `RateLimitFilter` (o lote tem o bucket próprio,
  `reactions-batch`);
- front: saíram `reactToPost`/`unreactToPost`/`reactToComment`/
  `unreactToComment` de `api/interactions.ts` e os tipos
  `ReactionResponse`/`CommentReactionResponse`;
- consumidores mapeados antes da remoção (padrão de código morto):
  nenhum chamador no front; os specs E2E
  `feed-relevance.spec.ts` e `public-profile.spec.ts`, que
  montavam cenário pelo unitário, migraram a montagem para o lote;
  os testes de integração que reagiam pelo unitário migraram para
  o lote, com as rejeições (bloqueio, post/comentário oculto, tipo
  inválido) afirmadas pelo descarte por item
  (`INTERACTION_NOT_ALLOWED`, `TARGET_NOT_FOUND`,
  `INVALID_REACTION_TYPE`).

## Defasagem de leitura

Contadores e "quem reagiu" leem do banco: durante a janela do
front (~10s), outros leitores veem o estado pré-flush — o mesmo
contrato das visualizações. Quem reagiu não vê defasagem (o front
é otimista e reconcilia com o resumo por item desta resposta).

Na lista de quem reagiu, conta desativada não aparece — e o
filtro é no SQL, antes do limit da página (#832, régua da #802):
filtrar depois da paginação encolhia a página e fazia o cursor
perder reações de contas ativas.

## Testes de aceite

`ReactionBatchIntegrationTest` (MockMvc):

- lote misto post + comentário aplica os dois, com contadores,
  escada (+3) e flag `reacted` conferidos no banco;
- lote repetido é idempotente (mesmos `at`, mesmos contadores);
- item mais velho que o carimbo (remoção atrasada e troca com o
  mesmo instante) é `STALE` e não muda o estado;
- item com mais de 24h é `EXPIRED`;
- troca de tipo não move contador nem score;
- alvo inexistente é `TARGET_NOT_FOUND` sem derrubar o lote;
- teto de 50 itens → 422; e-mail não confirmado → 403
  `EMAIL_NOT_CONFIRMED`;
- a sequência de gestos (reagir, trocar, desreagir, reagir) em
  lotes mantém contador e score a cada passo, e os endpoints
  unitários removidos respondem 404 (#789);
- notificação: reagir em lote notifica o autor; reagir e desfazer
  na mesma janela não notifica (listener `AFTER_COMMIT` exercitado
  com commit real da transação de teste);
- orçamento: lote de 10 itens custa o mesmo de statements que o
  de 2 (16 medidos), com teto absoluto no teste.

## Qualquer emoji (#855)

O tipo da reação deixou de ser o enum de cinco nomes: o banco
guarda **o próprio emoji** (migration V58 converte os cinco valores
gravados para o grafema de cada um nas duas tabelas e remove os
CHECK constraints; o histórico é a mesma linha, com o valor novo).

- **Validação** (`engagement.domain.ReactionEmoji`, ICU4J): a
  string inteira é **um único cluster de grafema** e uma sequência
  emoji válida (RGI) — base pictográfica com VS16/modificador,
  bandeira (par de indicadores regionais), keycap, sequência ZWJ
  ou sequência de tags. Rejeita texto, dígito/letra soltos, mais de
  um grafema, modificador solto e o que passar de **32 bytes** em
  UTF-8 depois de canonizar.
- **Canonização na escrita**: a base que admite VS16 e veio sem
  ele ganha o VS16 (❤ → ❤️, inclusive como primeira unidade de
  uma sequência ZWJ; no keycap, o VS16 entra antes da marca). Um
  emoji, uma forma gravada, um grupo — o agrupamento nunca racha
  o mesmo emoji em dois baldes por divergência de teclado.
- **Contrato**: no lote, `type` carrega o emoji (nome de enum
  antigo não é grafema e cai como item inválido, sem
  compatibilidade dupla — a troca é coordenada com o front, #854).
  Nas leituras, `myReactionType` virou `myReaction` (o meu emoji)
  e `reactionTypes` virou `reactionSummary`: lista de
  `{emoji, count}` por grupo, **contagem desc** (desempate pelo
  emoji), resolvida na mesma query de projeção de sempre
  (agregação por (alvo, emoji) + `string_agg` dos pares; orçamento
  intacto). No item aplicado do lote, `type` é o meu emoji e
  `reactionSummary` é o mesmo resumo agrupado do alvo.
- **Erros**: emoji inválido em superfície síncrona é **422
  `REACTION_EMOJI_INVALID`** (`InvalidReactionEmojiException`).
  No lote, item com emoji inválido é **descartado por item** com o
  código `INVALID_REACTION_TYPE` de sempre, sem derrubar o lote —
  a reconciliação do front corrige a tela na próxima leitura.
- **Quem reagiu** (`GET /posts/{id}/reactions`): a resposta ganha
  `groups` (emoji + contagem cheia do post inteiro, mesma
  visibilidade da lista — conta ativa, sem bloqueio/silêncio com
  quem lê) e `total`, na mesma query da página (coluna agregada).
  O parâmetro `type` (um emoji, canonizado na leitura) filtra a
  lista para um grupo só, com o cursor andando dentro do grupo;
  os grupos voltam completos em qualquer página. Cada item traz
  `emoji` no lugar do antigo `type`.
- **Não muda**: notificações (o evento carrega o emoji, o texto
  não muda), escada de relevância (o tipo nunca pesou), retenção
  e a reversão de engajamento de conta desativada — que segue
  escondendo os grupos da conta nas leituras, como escondia os
  tipos.
- **Front (#854)**: o clique simples continua sendo o ❤️. A
  bandeja mostra os **recentes do usuário** (localStorage, até 24,
  mais recente primeiro; sem recentes, os cinco clássicos) e o
  botão "+" abre o **picker próprio** (folha no celular, popover
  no desktop que abre abaixo do botão quando não há altura acima;
  busca insensível a acento; catálogo por codepoints num módulo
  único, em chunk lazy). O botão de reagir mostra o meu emoji; a
  pilha ao lado do contador mostra os 3 grupos mais reagidos. O
  "quem reagiu" é folha/modal com os chips por grupo em cabeçalho
  fixo de fundo sólido e a lista em infinite scroll por cursor
  (filtro `type` ao trocar de chip). A validação local espelha a
  do back (1 grafema via `Intl.Segmenter`, pictográfico/bandeira/
  keycap, tom de pele só em base `Emoji_Modifier_Base` (#911),
  teto de 32 bytes UTF-8): emoji inválido nem entra na
  fila, e item persistido da fila com o nome antigo do tipo é
  descartado na leitura. Desde a #889, a folha do picker no
  celular acompanha a viewport visual (base e altura máxima):
  com o teclado aberto, ela fica inteira acima dele, com a
  busca e os resultados visíveis — o teclado do iOS cobre a
  página sem encolher a viewport de layout.
- **Folha "quem reagiu" responsiva (#894)**: a lentidão relatada
  era percepção de espera, não a consulta (1 query, SQL de
  0,12–0,28 ms; os 356–651 ms por chamada são a latência de rede
  do ambiente). Sem mudar contrato nem SQL, a folha ganha:
  **skeleton** da lista na primeira abertura (no lugar do
  "Carregando..." seco); **placeholder** na troca de chip — a
  lista anterior fica visível e esmaecida enquanto a página do
  grupo chega (`keepPreviousData`), e a paginação espera os dados
  reais em vez de paginar sobre o placeholder; **pré-busca**
  limitada da primeira página dos **3 grupos mais reagidos** ao
  abrir (os grupos chegam ordenados por contagem desc; com 100
  emojis diferentes são 3 requisições extras, nunca uma por
  grupo), com os demais grupos sob demanda como sempre; e
  **filtro em memória só com a lista "Todos" comprovadamente
  completa** (carregou e não há próximo cursor) — incompleta, o
  filtro segue no servidor, que filtra antes de paginar, e a
  pré-busca nem dispara quando a lista já está completa. O
  `staleTime` de 30 s da leitura não muda. No estado placeholder
  (#907), a lista esmaecida **não aceita clique**
  (`pointer-events: none`) — as linhas exibidas são as do grupo
  anterior, não as do chip ativo — e o glifo de cada linha fica
  **sempre visível**, mostrando o emoji com que aquela pessoa
  reagiu em qualquer grupo selecionado.
