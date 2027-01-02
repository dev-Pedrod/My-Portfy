# Plan — #788 — Fila de reações em lote no front

Módulo novo `src/features/engagement/reactions/`, irmão do tracker
de impressões (`features/feed/impressions/`):

- `queue.ts` — núcleo fora do React: mapa de pendentes por alvo,
  persistência/TTL/teto, gatilhos de flush, transporte (axios;
  keepalive no pagehide), classificação de erro (transitório ×
  definitivo × 403 de e-mail × 401) e eventos
  (`changed`/`applied`/`reverted`/`email-not-confirmed`).
  `overlaySummary` é a matemática única de exibição.
- `useQueuedReaction.ts` — hook de alvo: estado confirmado do
  servidor + overlay derivado; o toggle lê o estado atual **da
  fila** (rajada no mesmo tick não depende de render).
- `ReactionQueueContext.tsx` — provider montado nas rotas: acorda a
  fila, reconcilia os **caches de comentários** nos eventos
  (o fio é dirigido pelo cache) e guarda o estado do aviso inline.
- `ReactionEmailNotice.tsx` — aviso inline do 403, exibido pelo
  PostComponent (cobre feed, detalhe e prévia, que moram nele).

Chamadores viram casca fina:

- `useToggleReaction` (post): usa `useQueuedReaction` e espelha a
  exibição no cache do feed a cada mudança (um patch só para
  otimista, reconciliado e revertido); invalida "quem reagiu" no
  `applied`.
- `useComments.toggleReaction` (comentário): função síncrona —
  registra na fila e pinta o overlay no cache com a matemática
  incremental de sempre; a reconciliação é do provider.
- `TopCommentPreview`: usa `useQueuedReaction` direto; some a
  implementação própria com `busy`/toast.
- `PostComponent`: clique síncrono, sem guarda/`disabled`/toast de
  reação; `PostReactions` perde a prop `reacting`.
- `AuthProvider`: logout e expiração chamam `clearReactionQueue()`.

Os endpoints unitários e seus wrappers (`reactToPost` etc.) seguem
no código até a #789 removê-los com o back; o front não os chama
mais no caminho de reação.
