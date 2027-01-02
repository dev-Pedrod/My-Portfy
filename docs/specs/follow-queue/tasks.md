# Tasks — #792 — Seguir em lote no front

- [x] `follows/queue.ts` + `batch.ts` + `storage.ts`: estado
      desejado por pessoa (publicId), colapso de gestos,
      `desired === base` sem tráfego, persistência
      `myportfy:follow-queue:v1` (teto 200, TTL 24h), flush
      10s/20 itens/visibilitychange/pagehide keepalive/online
      pelo axios
- [x] reconciliação por item: APPLIED adota resumo
      (`following`/`followerCount`), DISCARDED reverte só o alvo
      em silêncio, transitório mantém, 403 EMAIL_NOT_CONFIRMED
      reverte + aviso, 401 limpa a fila
- [x] `useQueuedFollow` + provider com invalidação (feed
      Seguindo, perfil e portfólio do alvo) e estado do aviso
      inline; `FollowEmailNotice` em posição fixa pelo provider
- [x] `FollowButton` como casca da fila (clique síncrono, sem
      `disabled`, sem toast) com a prop `userPublicId`;
      superfícies migradas: perfil, barra do portfólio,
      sugestões, busca e listas de seguidores/seguindo
- [x] contadores de seguidores pelo overlay do hook (cabeçalho
      do perfil e barra do portfólio, sem delta local)
- [x] bloquear descarta o gesto pendente da pessoa
      (`discardPendingFollowByUsername`); `useToggleFollow` e
      `useFollowUiStore` removidos; wrappers unitários sem
      chamadores no caminho de seguir (remoção é a #793)
- [x] overlay no reload a partir da base gravada;
      logout/expiração limpam a fila (AuthProvider)
- [x] testes Vitest da fila, do hook, do provider e do botão;
      E2E de seguir com esperas migradas para o lote + jornada
      de rajada com rede segurada
- [x] spec SDD em `docs/specs/follow-queue/`
