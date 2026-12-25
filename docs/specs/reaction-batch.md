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
{ "reactions": [
  { "target": "POST",    "id": "<publicId>", "type": "LIKE", "at": 1766690000000 },
  { "target": "COMMENT", "id": "<publicId>", "type": null,   "at": 1766690012000 }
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
- Item aplicado: `status: "APPLIED"` + o resumo autoritativo do
  alvo para quem reagiu (`reactionCount`, `reactedByMe`, `type` —
  o meu tipo atual, nulo quando não reagi — e `reactionTypes`), o
  mesmo formato que os endpoints unitários devolvem.
- Item descartado: `status: "DISCARDED"` + `code`, sem derrubar o
  lote: `TARGET_NOT_FOUND` (inexistente, removido, ou oculto pela
  moderação para quem não é o autor — as mesmas regras de
  visibilidade dos unitários), `INTERACTION_NOT_ALLOWED`
  (bloqueio em qualquer direção com o autor do post e, em
  comentário, também com o autor do comentário), `INVALID_TYPE`,
  `INVALID_TARGET`, `INVALID_ITEM`, `EXPIRED` e `STALE`.
- Rate limit: bucket próprio por conta (`reactions-batch`, 60/min),
  no mesmo esquema do lote de impressões.

### Erros de chamada (não são por item)

- Sem autenticação: 401, como nas demais interações.
- E-mail não confirmado: **403 `EMAIL_NOT_CONFIRMED` para a chamada
  inteira**, via `ConfirmedUser` — o mesmo comportamento dos
  endpoints unitários. A confirmação é propriedade de quem chama,
  não do item: não existe lote parcialmente confirmado. O front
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
   posts/comentários em ordem de id (serializa com os unitários,
   que travam o post), insert das reações novas (`ON CONFLICT DO
   NOTHING`), update das trocas de tipo, delete das remoções,
   deltas de `reaction_count` de post e de comentário (com a trava
   de não negativar dos unitários).
5. **Escada e flags** no mesmo passe (`PostViewRepository.
   applyReactionStates`, via `PostViewTracker`): garante as linhas
   de `post_view` das transições (quem interage, viu — com o bump
   de `view_count` das linhas criadas), delta de
   `engagement_score` de **+3/−3** lido do estado atual da flag
   `reacted` (troca de tipo: zero; `interacted` permanece
   histórico), exatamente a semântica do `markFlag` unitário.
6. **Atividade** do perfil em conjunto (`recordReactions`/
   `removeReactions`): só transições de post, como no unitário.
7. **Carimbos** dos itens aplicados, em conjunto.
8. **Resumos** para a resposta (contadores e tipos presentes, 1
   consulta por par alvo/contagem e alvo/tipos).

Orçamento medido no teste de integração: **16 statements por lote,
de 2 ou de 10 itens** — o passe não depende do tamanho do lote. O
caminho de leitura (feed, contadores, quem reagiu) não muda.

Para comentários, o passe espelha o que `CommentReactions` produz
hoje: linha em `comment_reactions` e o `reaction_count` do
comentário. Comentário não tem escada, flag nem notificação de
reação — como no unitário.

## Notificações líquidas

Só a transição **sem → com que sobreviveu ao lote** publica
`PostReactedEvent` (1 por autor/ator/post, no commit, pelo listener
de sempre): reagiu e desfez dentro da janela nunca existiu no
servidor e nunca notifica — menos spam que o unitário. Troca de
tipo não renotifica; remoção não notifica.

## Endpoint unitário: um caminho só por baixo

Nasce o serviço de aplicação único `ApplyReactionBatch`; o passe
serve 1 ou 50 itens. `PostReactionService` e `CommentReactions`
mantêm as validações do contrato unitário (post/comentário
travado, visibilidade, bloqueio, parse do tipo — com os mesmos
erros 404/403 de hoje) e delegam a aplicação a
`ApplyReactionBatch.applyDesired`, que roda o mesmo passe com
`at` = agora do servidor e força autoritativa (o gesto unitário é
síncrono: nunca é descartado como velho). O resumo devolvido é o
mesmo que os unitários montavam; no desreagir, o `type` da
resposta continua sendo o tipo removido (ou o pedido/padrão
`LIGHTNING` quando não havia reação), como no contrato atual.
**Nenhum endpoint é removido nesta issue** — a remoção dos
unitários, se um dia fizer sentido, é issue separada com o
mapeamento de consumidores (decisão do João, 2026-12-25).

## Defasagem de leitura

Contadores e "quem reagiu" leem do banco: durante a janela do
front (~10s), outros leitores veem o estado pré-flush — o mesmo
contrato das visualizações. Quem reagiu não vê defasagem (o front
é otimista e reconcilia com o resumo por item desta resposta).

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
- a mesma sequência (reagir, trocar, desreagir, reagir) em lotes e
  nos endpoints unitários produz os mesmos contadores e score;
- notificação: reagir em lote notifica o autor; reagir e desfazer
  na mesma janela não notifica (listener `AFTER_COMMIT` exercitado
  com commit real da transação de teste);
- orçamento: lote de 10 itens custa o mesmo de statements que o
  de 2 (16 medidos), com teto absoluto no teste.
