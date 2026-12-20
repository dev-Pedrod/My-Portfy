# Spec — provedores externos (plug-and-play)

Detalhe de implementação em `docs/architecture.md`.

- **Imagens**: Cloudinary (prioridade 10, free, compressão no
  browser + `f_auto,q_auto,w_1600,c_limit`) → S3 (20). Sem nenhum
  configurado: erro `IMAGE_STORAGE_NOT_CONFIGURED` e o post/perfil
  continua sem imagem. Delete roteia pela URL (`owns(url)`).
- **E-mail**: Brevo (10, free 300/dia, sender individual verificado,
  API HTTPS) → Resend (20, exige domínio próprio em produção) →
  SMTP (30, fallback; Render free bloqueia SMTP).
- Provedor novo = uma classe `@Component` implementando a interface
  + envs declaradas (`application.properties`, `render.yaml`,
  README) + teste. Nenhum `if` novo em service/controller.
- Segredos só em env vars do Render; nunca no repo.
- Chamadas a provedor têm timeout curto (HTTP: conexão 3s, leitura
  10s e-mail / 30s upload; SMTP 5s/10s): provedor mudo falha no
  prazo. Confirmação de conta não tem lock global.
