# Validation — #792 — Seguir em lote no front

- Vitest: suíte completa do front verde — 516 testes (102
  arquivos), incluindo:
  - `follows/queue.test.ts` (20): colapso de gestos,
    `desired === base` sem tráfego, base ancorada, persistência
    + overlay no reload, TTL de 24h, teto de 200, flush por lote
    (20) e por tempo (10s), visibilitychange/online, pagehide
    keepalive sem reconciliar, APPLIED adotando o resumo,
    clique de volta à base durante o voo (colapsa; a resposta
    do voo vira o estado), DISCARDED revertendo só o alvo, 5xx
    transitório, 403 EMAIL_NOT_CONFIRMED revertendo + evento do
    aviso, 401 e logout limpando a fila, bloqueio descartando o
    gesto pendente, overlay do contador nos dois sentidos.
  - `follows/useQueuedFollow.test.tsx` (5): clique síncrono sem
    rede com contador ajustado, rajada no mesmo tick colapsando,
    flush aplicado adotando o resumo autoritativo, descarte
    definitivo revertendo em silêncio, alvo sem publicId sem
    enfileirar.
  - `follows/FollowQueueContext.test.tsx`: 403 do lote liga o
    aviso inline e o dismiss desliga.
  - `FollowButton.test.tsx` (6, reescrito): seguir/desseguir
    síncronos sem rede, flush enviando o lote com o estado
    desejado, rajada sem tráfego, descarte revertendo o botão
    em silêncio (sem toast), botão ausente para o próprio
    usuário. Foi este teste que pegou o `onToggled?.(toggle())`
    curto-circuitando o gesto nas superfícies sem callback —
    corrigido no botão.
- `npx tsc --noEmit` limpo; `npm run e2e:typecheck` limpo.
- E2E (`e2e/follow.spec.ts`): as conferências de estado no
  servidor da jornada de seguir (lista de seguidores, feed
  Seguindo, contagem pós-deseeguir) agora esperam a resposta do
  `POST /users/follows/batch`; jornada nova de rajada com a
  rede do lote segurada por `page.route` (três cliques pintam
  e colapsam, um pedido só com o estado final). Execução da
  stack E2E é do CI (sem Docker nesta máquina), como na #788.
- Prettier aplicado nos arquivos tocados e `prettier --check`
  do repo verde (parte do `npm test`); guards do repo
  (`check-no-emoji.py`, `check-no-native-dialogs.py`) verdes.
