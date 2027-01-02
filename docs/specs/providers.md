# Spec — provedores externos (plug-and-play)

Detalhe de implementação em `docs/architecture.md`.

- **Imagens**: Cloudinary (prioridade 10, free, arquivo original
  guardado + URL salva com `f_auto,q_auto:best`; derivadas por
  contexto na exibição) → S3 (20). Sem nenhum
  configurado: erro `IMAGE_STORAGE_NOT_CONFIGURED` e o post/perfil
  continua sem imagem. Delete roteia pela URL (`owns(url)`).
- **E-mail**: Brevo (10, free 300/dia, sender individual verificado,
  API HTTPS) → Resend (20, exige domínio próprio em produção) →
  SMTP (30, fallback; Render free bloqueia SMTP). O SMTP só entra
  na escada com `SPRING_MAIL_HOST` configurado (#901): sem host,
  ele nem é tentado, e a recusa por cota das APIs não é mascarada
  pela falha de um SMTP inexistente. Sem `SPRING_MAIL_PORT`, a
  porta assumida é a de submissão (587).
- **Failover de e-mail (#861)**: a entrega percorre a escada dos
  provedores configurados e desce ao próximo SOMENTE em recusa por
  cota/limite — HTTP 429, 402 ou 5xx; 4xx com "quota" no corpo; erro
  de rede HTTP; falha de transporte SMTP. 4xx de validação (endereço
  inválido etc.) reprova igual em todos e propaga na hora, sem
  failover; erro de configuração/programação também não desce. Envio
  confirmado encerra a escada (sem duplicar), e cada tentativa sai na
  métrica `myportfy.provider.requests` com o provedor e o desfecho —
  é assim que se sabe qual degrau entregou, sem persistir e-mail.
- **Orçamento por provedor (#861)**: cada degrau tem o seu teto no
  `EmailBudget` (em memória, fuso America/Sao_Paulo) — esgotar um não
  bloqueia o próximo. Brevo: 300/dia (`EMAIL_BREVO_DAILY_LIMIT`);
  Resend: 100/dia (`EMAIL_RESEND_DAILY_LIMIT`) e 3.000/mês
  (`EMAIL_RESEND_MONTHLY_LIMIT`); SMTP: sem teto próprio. Em cada
  provedor, os últimos 20% do teto são reserva do e-mail essencial
  (confirmação/reset); o digest para nos 80%. A reserva de uma
  tentativa recusada é devolvida (quem não enviou não gasta cota).
  Sem orçamento em nenhum degrau: essencial lança `EmailException`
  e o digest é adiado (retorna false). Os contadores são em memória
  (instância única; restart reinicia), por isso os tetos ficam
  abaixo ou iguais à cota real de cada plano — persistir a contagem
  exigiria schema novo, fora do escopo da #861.
- **Template Brevo do digest de notificações**: com
  `BREVO_NOTIFICATION_TEMPLATE_ID` (id do template editável no painel
  do Brevo), o envio usa `templateId` + `params`
  (`recipientName`, `unreadCount` com o total de não lidas,
  `otherCount` com a contagem das agrupadas, `latestNotification`
  com `text`/`url` da mais recente, `notificationsUrl`, `deepLink`)
  e editar o template no painel reflete no próximo e-mail, sem
  deploy. Sem a env, ou se a API rejeitar o template
  (ausente/inválido), o envio cai para o HTML do código
  (`NotificationDigestHtml.buildNotificationDigest`), com o mesmo
  conteúdo e deep links.
- Provedor novo = uma classe `@Component` implementando a interface
  + envs declaradas (`application.properties`, `render.yaml`,
  README) + teste. Nenhum `if` novo em service/controller.
- Segredos só em env vars do Render; nunca no repo.
- Chamadas a provedor têm timeout curto (HTTP: conexão 3s, leitura
  10s e-mail / 30s upload; SMTP 5s/10s): provedor mudo falha no
  prazo. Confirmação de conta não tem lock global.
