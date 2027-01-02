# Validation — #788 — Fila de reações em lote no front

- Vitest: suíte completa do front verde — 490 testes (100
  arquivos), incluindo:
  - `reactions/queue.test.ts` (18): colapso de gestos,
    `desired === base`, base ancorada, persistência + overlay no
    reload, TTL de 24h, teto de 200, flush por lote (20) e por tempo
    (10s), visibilitychange/online, pagehide keepalive sem
    reconciliar, APPLIED, corrida clique × flush, DISCARDED
    revertendo só o alvo, 5xx transitório, 403 EMAIL_NOT_CONFIRMED
    revertendo + evento do aviso, 401 e logout limpando a fila.
  - `hooks/useReactions.test.tsx` (8): clique síncrono sem rede,
    reconciliação pelo resumo, reversão silenciosa, transitório
    mantém, espelho no cache infinite do feed, rajada sem tráfego.
  - `hooks/useComments.test.tsx`: toggle síncrono otimista e resumo
    do lote prevalecendo via provider.
  - `reactions/ReactionQueueContext.test.tsx`: 403 do lote liga o
    aviso inline e o dismiss desliga.
  - `TopCommentPreview.test.tsx`: reagir na prévia é otimista pela
    fila (contador anda na hora, gesto pendente).
  - `PostComponent.test.tsx`: clique registra o desired na fila;
    visitante vai ao login sem enfileirar.
- `npx tsc --noEmit` limpo; `npm run e2e:typecheck` limpo.
- E2E (`e2e/feed.spec.ts`): esperas das jornadas de reação migradas
  do endpoint unitário para `POST /posts/reactions/batch`; jornada
  nova de rajada com a rede do lote segurada por `page.route`
  (cliques pintam e colapsam, um pedido só com o estado final).
  Execução da stack E2E é do CI (sem Docker nesta máquina); a
  jornada de rajada cumpre o critério da issue com a API em lote
  respondendo atrasada de propósito via fulfill.
- Prettier aplicado nos arquivos tocados; guards do repo
  (`check-no-emoji.py`, `check-no-native-dialogs.py`) sem novas
  ocorrências no caminho de reação.
