# Plan — #792 — Seguir em lote no front

Módulo novo `src/features/social/follows/`, irmão estrutural da
fila de reações (`features/engagement/reactions/`), dentro da
feature social dona do seguir:

- `queue.ts` — núcleo fora do React: mapa de pendentes por
  publicId, persistência/TTL/teto, gatilhos de flush, transporte
  (axios; keepalive no pagehide), classificação de erro
  (transitório × definitivo × 403 de e-mail × 401), descarte por
  bloqueio e eventos
  (`changed`/`applied`/`reverted`/`email-not-confirmed`).
  `overlayFollow` é a matemática única de exibição (estado +
  contador pelo delta).
- `batch.ts` — corpo do `POST /users/follows/batch` e
  normalização da resposta por item (`userId`, `status`,
  `following`, `followerCount`).
- `storage.ts` — localStorage `myportfy:follow-queue:v1`
  (teto 200, TTL 24h), leitura tolerante a lixo.
- `useQueuedFollow.ts` — hook de alvo: estado confirmado do
  servidor + overlay derivado; o toggle lê o estado atual **da
  fila** (rajada no mesmo tick não depende de render) e devolve
  o novo estado para callbacks síncronos (`onToggled`).
- `FollowQueueContext.tsx` — provider montado nas rotas ao lado
  do das reações: acorda a fila, invalida no `applied` o feed
  Seguindo e o perfil/portfólio do alvo (como a mutation
  unitária fazia) e guarda o estado do aviso inline.
- `FollowEmailNotice.tsx` — aviso inline do 403, instância única
  em posição fixa renderizada pelo provider (o botão de seguir
  mora em superfícies variadas), mesmo texto e reenvio do
  PostModal.

Chamadores viram casca fina:

- `FollowButton`: usa `useQueuedFollow`; clique síncrono, sem
  `disabled`, sem toast; ganha a prop `userPublicId`. (Armadilha
  registrada: o toggle precisa rodar fora do `?.` do callback —
  `onToggled?.(toggle())` curto-circuita os argumentos e o gesto
  some nas superfícies sem callback.)
- Superfícies passam o publicId: `SuggestionList` (autor do
  post), `SearchPage` (resultado de usuário), `FollowListDialog`
  (item da lista), `ProfileHeader` (dono do perfil) e
  `PortfolioSocialBar` (nova prop `userPublicId`).
- `ProfileHeader` e `PortfolioSocialBar` leem o contador de
  seguidores pelo mesmo hook (overlay), no lugar do delta local
  que a barra mantinha via `onToggled`.
- `useBlockMute`: ao bloquear, chama
  `discardPendingFollowByUsername` no lugar do override da store
  removida.
- `AuthProvider`: logout e expiração chamam `clearFollowQueue()`.

Saem: `useToggleFollow` (hook do caminho unitário) e
`useFollowUiStore` (override que a fila substitui). Os endpoints
unitários e seus wrappers (`followUser`/`unfollowUser`) seguem
no código até a #793 removê-los com o back; o front não os
chama mais no caminho de seguir.
