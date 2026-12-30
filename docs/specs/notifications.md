# Spec — notificações

- Geradas por listener de Domain Events após commit
  (`PostReactedEvent`, `PostCommentedEvent`, `UserFollowedEvent`);
  outbox só se virar crítico.
- Tipos: `POST_REACTION`, `POST_COMMENT`, `COMMENT_REPLY`, `MENTION`,
  `FOLLOW` (novo seguidor, sem post: `post_id` opcional; agrupada
  como reação — "fulano e mais 3 começaram a seguir você" —, entra
  no digest de e-mail de 1h, unfollow não notifica e refollow em
  24h não renotifica; clique leva ao portfólio de quem seguiu)
  (menção em publicação/comentário, criação e edição; sem duplicar
  na mesma publicação/comentário, nunca a si mesmo). Nunca
  notifica a si mesmo; resposta notifica autor do comentário pai e
  autor do post (sem duplicar). **Notificação única da resposta
  (#606):** quem foi respondido recebe só `COMMENT_REPLY` — a
  `MENTION` para ele é suprimida no listener de menções (o evento
  carrega o `parentAuthorId`), valendo para a menção automática e
  para a menção digitada no mesmo comentário; terceiros mencionados
  na resposta recebem `MENTION` normal. Reação repetida do mesmo ator no mesmo
  post não empilha notificação não lida (dedupe por `group_key`).
- API: `GET /notifications` (cursor, recentes primeiro),
  `GET /notifications/unread-count`, `POST /notifications/{id}/read`,
  `POST /notifications/read-all`. Notificação de outro usuário é 404.
- Front: sino com badge e dropdown na navbar, polling leve de 60s do
  contador (pausado com aba oculta). No celular (≤768px), o painel
  abre como folha de baixo para cima a partir da barra inferior
  (#608): renderizado via portal no `document.body` (o
  `backdrop-filter` da navbar prende o `position: fixed` dos
  filhos), ancorado ~0.8rem acima da barra com a `safe-area`, altura
  máxima `min(54rem, 100svh - 18rem)` e a lista rolando por dentro.
  A pontinha na borda inferior aponta para o item Notificações com
  a posição medida no clique (centro real do item na barra).
  Tocar de novo no item fecha o painel (o fechamento por
  clique-fora ignora o item marcado, senão o clique repassado ao
  sino reabriria), e o painel fecha junto quando a barra inferior
  se esconde (diálogo aberto ou campo focado). No desktop, o
  dropdown ancorado no sino não muda. O dropdown abre com as 5
  notificações mais recentes (`limit=5`, cursor opaco) e carrega as
  próximas páginas ao rolar até perto do fim (sentinel com
  IntersectionObserver, sem requisição concorrente nem item duplicado);
  fechar descarta as páginas e reabrir volta às 5 mais recentes.
  Clique em qualquer parte do item marca lida e leva a
  `/post/:id` (com `?comment=<id>` destacando e rolando até o
  comentário quando a notificação é de comentário/resposta/menção
  em comentário). Nome/avatar levam ao perfil. Quando o alvo é uma
  resposta, o front resolve o fio pelo id da própria resposta (o
  endpoint de respostas aceita qualquer membro do fio como âncora)
  e o expande antes de rolar e destacar; alvo removido ou
  inexistente abre a publicação normalmente, sem destaque (#650).
  Sem tempo real na v1 (Render free). E-mail: só depois do atraso
  configurado (`email_due_at`) e apenas se ainda não vista no site;
  job leve a cada 5 min agrupa por usuário num e-mail só via provedor
  plug-and-play e marca `email_sent_at` após o envio. Atraso e
  liga/desliga do digest são configuráveis por ambiente (#862):
  `NOTIFICATIONS_EMAIL_DELAY` (propriedade `notifications.email.delay`,
  padrão `1h`) substitui o atraso fixo de 1h no carimbo do
  `email_due_at`, e `NOTIFICATIONS_EMAIL_ENABLED` (propriedade
  `notifications.email.enabled`, padrão ligado) é checado no job —
  desligado, o job não envia nem marca nada e as notificações
  pendentes ficam intactas; religando, o que estiver vencido e não
  lido volta a ser elegível. E-mails essenciais (confirmação de
  conta, recuperação de senha) não usam o digest e não passam por
  esse liga/desliga. O e-mail usa a casca visual do site (#1058) e
  mostra só a notificação mais recente, com deep link ao
  post/comentário (`/post/:id?comment=<id>`); as demais são
  agrupadas no cartão "E mais N notificações" e o cabeçalho traz o
  sino com o badge do total de não lidas. Sino, botão principal e
  "Ver todas" abrem `/feed?notifications=1`, já com o dropdown de
  notificações aberto.
  Com `BREVO_NOTIFICATION_TEMPLATE_ID`, o template editável do Brevo
  substitui o HTML do código (fallback automático se rejeitado);
  variáveis em `docs/specs/providers.md`.
- Ator silenciado/bloqueado (#264) não gera notificação (menção
  inclusive; destinatários resolvidos em 1 query no banco, sem
  query por destinatário) e notificações existentes dele somem da
  lista, do contador e do digest de e-mail enquanto durar o
  silêncio/bloqueio; marcar todas lidas só marca as visíveis, então
  ao desfazer elas voltam não lidas.
- Ator com a conta desativada (#832) segue a mesma régua de
  visibilidade: as notificações dele somem da lista, do contador
  de não lidas e do marcar-todas, e o marcar como lida individual
  responde 404 — lista, selo e marcação nunca divergem.
- Apagar o post remove as notificações dele (cascade). Retenção
  automática fica para depois.
- Identificador público (#570): a notificação expõe `publicId`
  (UUID, migration V44) e nenhum id sequencial — saem `id`, `postId`
  e `commentId` numéricos; ficam `postPublicId` e `commentPublicId`.
  Marcar como lida (`POST /notifications/{id}/read`) resolve o
  `publicId` (desde a #592, só ele; número é 404).
