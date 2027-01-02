# Plan — #458 — Fundação do login social

## Desenho

Tudo no módulo `authentication` (dono de login/sessão), seguindo o
padrão de provedor plug-and-play do projeto (Strategy + beans, como
imagem/e-mail): provedor novo é um adaptador novo, sem `if` de
provedor em service/controller. O fluxo é implementado sobre as
primitivas do Spring (RestClient/Jackson) atrás da porta do
adaptador, em vez do DSL `oauth2Login` do Spring Security OAuth2
Client: a sessão do produto é JWT em cookie httpOnly, stateless,
com refresh rotativo próprio, e o DSL imporia sessão de servidor e
um modelo de usuário paralelo. As garantias do fluxo (state, PKCE
S256, nonce, redirect URI fechada) são do núcleo e testadas aqui.

- **Migration V39** `external_identity`: `user_id` FK cascade para
  `_user`, `provider` com check `GOOGLE/GITHUB/LINKEDIN/FAKE`,
  `provider_user_id`, `email_at_link`, `email_verified`,
  `created_at`, `last_login_at`; uniques `(provider,
  provider_user_id)` e `(provider, user_id)`; índice por `user_id`.
  Sem backfill, sem coluna nova em `_user`. Rollback: dropar a
  tabela. O valor `FAKE` existe no check só para a stack descartável
  de E2E conseguir persistir identidades do provedor falso; o
  adaptador falso é gated por perfil (`test`/`e2e`) e nunca existe
  nos perfis `dev`/produção.
- **State/PKCE/nonce moram em cookie assinado**: a autenticação é
  stateless e não há sessão de servidor. O cookie `oauth_pending`
  (httpOnly, SameSite=Lax, caminho configurável por
  `OAUTH_PENDING_COOKIE_PATH` — `/auth/oauth` direto,
  `/api/auth/oauth` atrás do proxy, como o cookie de refresh — e
  10 min) carrega
  provider, state, `code_verifier`, nonce, intenção
  (login/vínculo) e o id do usuário no vínculo, assinado com
  HMAC-SHA256 de chave derivada do segredo do JWT. Cookie legível
  pelo cliente sem integridade não entra; com assinatura, o
  verificador não pode ser forjado nem trocado.
- **Redirect URI fechada por env**: `OAUTH_PUBLIC_BASE_URL`
  (ex.: `https://dev-myportfy.netlify.app/api`) monta a redirect
  URI registrada no provedor; nunca derivada da requisição (o proxy
  do Netlify entrega host/caminho do Render). Início e callback
  entram pelo domínio do front, via proxy `/api`, para o cookie de
  sessão nascer same-site. Destinos pós-login são caminhos internos
  fixos sob `OAUTH_FRONTEND_BASE_URL`.
- **Adaptador** (`ExternalIdentityProvider`, em `application`;
  implementações em `infrastructure/oauth`): `authorizationUrl`,
  `exchangeCode` → `ExternalProfile` (id estável, nome, e-mail,
  `email_verified`, foto). Registro por enum `ExternalProvider`;
  adaptador ausente = provedor desabilitado.
- **Resolução do callback** (`CompleteExternalLogin`):
  identidade conhecida → login (atualiza `last_login_at`);
  intenção de vínculo → grava na conta da sessão (identidade de
  outro usuário é conflito); identidade nova + e-mail existente →
  conflito sem mescla; identidade nova → cria conta (username
  sugerido com sufixo em colisão, sem senha, e-mail confirmado só
  se verificado; não verificado publica `UserRegisteredEvent` e cai
  na confirmação normal), importa a foto e abre sessão.
- **Sessão** igual à do login por senha: access JWT em cookie +
  refresh rotativo emitido por `RefreshTokenService`.
- **Criação de conta** por caso de uso novo na API pública de
  `account` (`ExternalUserRegistration`), para não importar
  infraestrutura alheia (quarentena de arquitetura intacta).
- **Contas conectadas**: `GET /users/me/external-identities`,
  `DELETE /users/me/external-identities/{provider}` (guarda do
  último meio de entrada) e `GET /auth/oauth/providers` (só os
  habilitados). Front: card em Configurações com listar/conectar/
  desconectar, estados de loading/erro e toast; página de login
  mostra a mensagem de conflito quando volta com
  `?external=conflict`.
- **Provedor falso** (perfis `test`/`e2e`): página de autorização
  própria com cenários (verificado, não verificado, e-mail livre
  via formulário) que redireciona ao callback com um código que o
  adaptador falso resolve no perfil — cobre cadastro, login,
  vínculo, conflito, não verificado e a guarda do desvínculo nos
  testes de integração e na jornada E2E.

## Fora desta issue

Provedores reais (#459 Google, #460 GitHub, #461 LinkedIn), cada
um um adaptador + envs + app registrado no provedor.
