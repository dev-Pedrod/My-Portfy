# Spec — auth e e-mail

- Login por **username ou e-mail** (`POST /login`), JWT em cookie
  httpOnly `myportfy_token` (+ Bearer aceito). Credencial errada:
  401 `INVALID_CREDENTIALS`, mensagem genérica, sem vazar o campo.
- Logout idempotente: `POST /auth/logout` sempre 204 limpando o
  cookie. Front só desloga em 401.
- Cadastro retorna `emailConfirmationSent`: `true` só se o envio não
  falhou **e** o provedor entrega a qualquer destinatário. Falha de
  e-mail nunca derruba o cadastro nem é prometida na UI.
- Confirmação/reset/reativação por token com expiração; reenvio em
  `POST /auth/resend-confirmation` (204; 409 `EMAIL_ALREADY_CONFIRMED`
  se já confirmado) e visível no `/profile`.
- Troca de senha confere a atual (401 se errada, 422 se inválida).
- Validação de cadastro espelhada front/back (username, e-mail,
  nome, senha, confirmação), erros inline + 422 do servidor.
- E-mail sai pelo provedor plug-and-play (ver providers.md);
  remetente de teste (onboarding@resend.dev) só entrega ao dono da
  conta — produção usa Brevo com sender verificado.
