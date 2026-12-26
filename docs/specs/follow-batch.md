# Seguir em lote — #791

## Problema

Seguir hoje é um endpoint unitário por gesto (`PUT`/`DELETE
/users/{username}/follow`): o front espera o retorno do back para
liberar o próximo clique, e seguir várias pessoas em sequência
vira uma espera por gesto. É o mesmo problema que as reações
resolveram com lote (#787) — com a mesma diferença central:
**seguir é estado** (seguindo ou não, por pessoa), não evento.

## Decisão (João, 2026-12-25)

Seguir entra no modelo de lote das reações, mas em **lote
separado**: outra fila no cliente, outro endpoint, outro bucket
de rate limit. Salvar fica fora dos lotes por enquanto. Proposta
completa: `my-portfy-reacoes-em-lote-proposta.md`.

## Contrato

```
POST /users/follows/batch   (autenticado, e-mail confirmado)
{ "items": [
  { "userId": "<publicId>", "following": true,  "at": 1766690000000 },
  { "userId": "<publicId>", "following": false, "at": 1766690012000 }
] }
→ 200 { "results": [ <um item por alvo, na ordem do pedido> ] }
```

- `following` é o estado final desejado (passar a seguir ou
  deixar de seguir). `at` é o instante do cliente em epoch
  millis; ausente, vale o instante do servidor.
- Item repetido para o mesmo alvo no mesmo lote: vale o de maior
  `at` (empate: o último) e a resposta traz um resultado só por
  alvo.
- Teto de **50 itens** por lote (acima: 422 `FOLLOW_BATCH_INVALID`).
- Item aplicado: `status: "APPLIED"` + o resumo autoritativo do
  alvo para quem segue (`following` — o meu estado atual — e
  `followerCount` — o contador do alvo), o mesmo conteúdo que o
  `FollowState` dos endpoints unitários devolve.
- Item descartado: `status: "DISCARDED"` + `code`, sem derrubar o
  lote: `TARGET_NOT_FOUND` (publicId inexistente), `USER_INACTIVE`
  (conta desativada/excluída — `disabled_at` preenchido),
  `SELF_FOLLOW_NOT_ALLOWED` (o alvo é quem chama),
  `INTERACTION_NOT_ALLOWED` (bloqueio em qualquer direção com o
  alvo, ou alvo silenciado por quem chama — só para passar a
  seguir; desseguir nunca é barrado), `INVALID_ITEM` (item sem
  alvo ou sem estado), `INVALID_TIMESTAMP` (`at` ≤ 0 ou mais de
  5 min no futuro — relógio do cliente sem conserto), `EXPIRED` e
  `STALE`.
- Rate limit: bucket próprio por conta (`follows-batch`, 60/min),
  no mesmo esquema do lote de reações.

### Erros de chamada (não são por item)

- Sem autenticação: 401, como nas demais interações.
- E-mail não confirmado: **403 `EMAIL_NOT_CONFIRMED` para a
  chamada inteira**, via `ConfirmedUser` — o mesmo comportamento
  dos endpoints unitários e do lote de reações. A confirmação é
  propriedade de quem chama, não do item.

### Desvios registrados em relação ao unitário

- **Conta desativada**: no unitário, seguir usuário desativado é
  404 `USER_NOT_FOUND` (a resolução por username só enxerga
  contas ativas). No lote, o alvo resolve pelo publicId exista ou
  não a conta ativa, e o descarte é `USER_INACTIVE` — o cliente
  distingue "não existe" de "não está mais aqui" sem uma chamada
  por item.
- **Silêncio**: no unitário, silenciar não impede seguir (o
  silêncio é unilateral e invisível, e não desfaz follow). No
  lote, passar a seguir quem eu silenciei é descartado
  (`INTERACTION_NOT_ALLOWED`): o estado desejado contradiz o
  silêncio ativo, e aplicar criaria um follow que o feed de quem
  segue nunca mostraria. Desseguir alvo silenciado segue livre.

## Anti-ressurreição e validade

- Cada item carrega o instante do cliente (`at`). O servidor
  guarda o carimbo da última ação aplicada por (seguidor,
  seguido); item com `at` **mais velho ou igual** ao carimbo e
  estado desejado diferente do atual é ignorado (`STALE`) —
  último a agir vence, pelo relógio do ato, não pela ordem de
  chegada. Item cujo estado desejado já é o atual é aplicado
  como no-op mesmo com `at` antigo: é o que torna o reenvio do
  mesmo lote idempotente.
- **Validade de 24h**: item com `at` anterior a 24h é descartado
  (`EXPIRED`), como nas reações.

### Modelagem do carimbo (decisão registrada)

Como nas reações, o carimbo **não cabe em estado existente**: a
linha de `user_follow` **some no desseguir** — justamente o caso
que precisa do carimbo. **Migration V54** — tabela própria
`follow_stamp` (`follower_id`, `following_id`, `acted_at`; PK
nas duas primeiras; FK para `_user` nos dois lados com
`on delete cascade`, como a própria `user_follow`). Entidade
`FollowStamp` espelha a tabela (schema de teste create-drop +
`validate` em produção), no padrão de `ReactionStamp`. O
carimbo só anda para a frente (insert se falta, update se o
novo `at` é maior).

## Aplicação: um passe em conjunto

Nada de laço item a item com save por item. Uma transação
(`ApplyFollowBatch` + `FollowBatchRepository`, SQL nativo via
`IN` e `CASE` parametrizado):

1. **Resolução e classificação** (3 consultas): usuários pelos
   publicIds (com `disabled_at`), bloqueios em qualquer direção
   e silêncios ativos de quem chama sobre os alvos.
2. **Foto do estado atual**: minhas relações com os alvos e os
   carimbos (1 consulta cada).
3. **Diff em memória** (≤50 itens): transição por alvo —
   não segue→segue, segue→não segue, no-op — e filtro de
   `STALE`.
4. **Aplicação em conjunto**: trava das linhas dos usuários
   alvo em ordem de id (serializa com os unitários e entre
   lotes), insert das relações novas (`ON CONFLICT DO
   NOTHING`), delete das removidas, atividades de perfil em
   conjunto (`recordFollows`/`removeFollows`) e carimbos dos
   itens aplicados.
5. **Resumos** para a resposta: contadores de seguidores dos
   alvos em 1 consulta agregada (`GROUP BY`).

Não há coluna desnormalizada de seguidores: o contador exibido
é contagem sobre `user_follow`. Aplicar só a transição líquida
(insert/delete reais, nunca reescrever o que já está no estado
desejado) é o que mantém o contador consistente — seguir e
desseguir no mesmo lote colapsam no diff antes de tocar o
banco, e o reenvio do mesmo lote é no-op.

Orçamento medido no teste de integração: **11 statements por
lote, de 2 ou de 10 itens** — o passe não depende do tamanho do
lote.

## Notificações líquidas

Só a transição **sem → seguindo que sobreviveu ao lote** publica
`UserFollowedEvent` (1 por alvo, no commit, pelo listener de
sempre, que já tem a janela anti-refollow de 24h): seguir e
desseguir dentro da janela nunca existiu no servidor e nunca
notifica. Desseguir não notifica — como no unitário.

## Endpoint unitário: um caminho só por baixo

Nasce o serviço de aplicação único `ApplyFollowBatch`; o passe
serve 1 ou 50 itens. `FollowService` mantém as validações do
contrato unitário (resolução por username, auto-seguir 422,
bloqueio 403) e delega a aplicação a
`ApplyFollowBatch.applyDesired`, que roda o mesmo passe com
`at` = agora do servidor e força autoritativa (o gesto unitário
é síncrono: nunca é descartado como velho). O resumo devolvido
é o mesmo que os unitários montavam. Com a delegação, os
métodos de escrita exclusivos do `FollowRepository`
(`insert`/`delete`/`followerCount`) ficaram sem chamador e
saíram; as listas e a resolução por username ficam.
**Nenhum endpoint é removido nesta issue** — a remoção dos
unitários é a #793, depois que o front migrar (#792).

## Defasagem de leitura

Contadores e listas de seguidores leem do banco: durante a
janela do front (~10s), outros leitores veem o estado pré-flush
— o mesmo contrato das visualizações e das reações. Quem segue
não vê defasagem (o front é otimista e reconcilia com o resumo
por item desta resposta).

## Testes de aceite

`FollowBatchIntegrationTest` (MockMvc):

- lote misto (seguir dois, desseguir um) aplica com contadores
  conferidos no banco e na resposta;
- lote repetido é idempotente (mesmos `at`, mesmos contadores,
  sem duplicar relação nem atividade);
- seguir+desseguir do mesmo alvo **no mesmo lote** colapsa pelo
  `at` maior: nenhum dos dois gestos toca o banco;
- item mais velho que o carimbo (desseguir atrasado e troca com
  o mesmo instante) é `STALE` e não muda o estado — inclusive
  contra gesto feito pelo endpoint unitário, que também grava
  carimbo;
- item com mais de 24h é `EXPIRED`; `at` ≤ 0 ou no futuro é
  `INVALID_TIMESTAMP`;
- alvo inexistente é `TARGET_NOT_FOUND` sem derrubar o lote;
  auto-seguir é `SELF_FOLLOW_NOT_ALLOWED`; conta desativada é
  `USER_INACTIVE`; bloqueio (qualquer direção) e silêncio ativo
  são `INTERACTION_NOT_ALLOWED` para seguir, mas desseguir
  segue livre;
- teto de 50 itens → 422; e-mail não confirmado → 403
  `EMAIL_NOT_CONFIRMED`;
- a mesma sequência (seguir, desseguir, seguir) em lotes e nos
  endpoints unitários produz os mesmos contadores e estado;
- notificação: seguir em lote notifica o seguido; o colapso
  seguir+desseguir no mesmo lote não notifica (listener
  `AFTER_COMMIT` exercitado com commit real da transação de
  teste);
- orçamento: lote de 10 itens custa o mesmo de statements que
  o de 2, com teto absoluto no teste.

## Remoção dos endpoints unitários (#793)

- `PUT`/`DELETE /users/{username}/follow` removidos do back
  (`FollowController`), com `FollowService.follow/unfollow`, o
  `targetId` que só eles usavam e o record `FollowState`; o lote é
  o único caminho de escrita de seguir. As listas
  (`GET /users/{username}/followers|following`) ficam.
- O padrão `follow` saiu do bucket de conteúdo do rate limit
  (ficam `mute|block`); o lote segue no bucket próprio
  `follows-batch`.
- Front: `followUser`/`unfollowUser` e o tipo `FollowState`
  removidos — a fila da #792 já era o único caminho de clique.
- Testes que usavam o unitário como massa migraram para o lote
  (helper `followViaBatch`/`followBatchCall`); os unitários
  respondem 404, com teste de contrato em
  `FollowBatchIntegrationTest`.
