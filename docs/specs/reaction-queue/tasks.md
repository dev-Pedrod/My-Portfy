# Tasks — #788 — Fila de reações em lote no front

- [x] `reactions/queue.ts`: estado desejado por alvo (post e
      comentário), colapso de gestos, `desired === base` sem
      tráfego, persistência `myportfy:reaction-queue:v1` (teto 200,
      TTL 24h), flush 10s/20 itens/visibilitychange/pagehide
      keepalive/online pelo axios
- [x] reconciliação por item: APPLIED adota resumo, corrida clique ×
      flush preserva o desired novo, DISCARDED reverte só o alvo,
      transitório mantém, 403 EMAIL_NOT_CONFIRMED reverte + aviso,
      401 limpa a fila
- [x] `useQueuedReaction` + provider com reconciliação dos caches
      de comentários e estado do aviso inline
- [x] post: `useToggleReaction` como casca da fila; PostComponent
      sem guarda anti-clique, sem `disabled`, sem toast de reação;
      PostReactions sem a prop `reacting`
- [x] comentário: `toggleReaction` síncrono no `useComments`;
      PostComments sem await/toast no caminho de reação
- [x] prévia do comentário relevante na fila (otimista, com reversão)
- [x] overlay no reload a partir da base gravada; logout/expiração
      limpam a fila (AuthProvider)
- [x] aviso inline de confirmação de e-mail disparado pelo 403 do
      lote, com reenvio (mesmo texto do PostModal)
- [x] testes Vitest da fila, dos hooks e da prévia; jornadas E2E
      migradas para o lote + jornada de rajada com rede segurada
- [x] spec SDD em `docs/specs/reaction-queue/`
