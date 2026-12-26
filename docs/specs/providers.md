# Spec — provedores externos (plug-and-play)

Detalhe de implementação em `docs/architecture.md`.

- **Imagens**: Cloudinary (prioridade 10, free, arquivo original
  guardado + URL salva com `f_auto,q_auto:best`; derivadas por
  contexto na exibição) → S3 (20). Sem nenhum
  configurado: erro `IMAGE_STORAGE_NOT_CONFIGURED` e o post/perfil
  continua sem imagem. Delete roteia pela URL (`owns(url)`).
- **E-mail**: Brevo (10, free 300/dia, sender individual verificado,
  API HTTPS) → Resend (20, exige domínio próprio em produção) →
  SMTP (30, fallback; Render free bloqueia SMTP).
- **Template Brevo do digest de notificações**: com
  `BREVO_NOTIFICATION_TEMPLATE_ID` (id do template editável no painel
  do Brevo), o envio usa `templateId` + `params`
  (`recipientName`, `notificationCount`, `notifications[]` com
  `text`/`url`, `notificationsUrl`, `deepLink`) e editar o template
  no painel reflete no próximo e-mail, sem deploy. Sem a env, ou se
  a API rejeitar o template (ausente/inválido), o envio cai para o
  HTML menta/navy do código (`EmailHtml.buildNotificationDigest`),
  com o mesmo conteúdo e deep links.
- Provedor novo = uma classe `@Component` implementando a interface
  + envs declaradas (`application.properties`, `render.yaml`,
  README) + teste. Nenhum `if` novo em service/controller.
- Segredos só em env vars do Render; nunca no repo.
- Chamadas a provedor têm timeout curto (HTTP: conexão 3s, leitura
  10s e-mail / 30s upload; SMTP 5s/10s): provedor mudo falha no
  prazo. Confirmação de conta não tem lock global.
