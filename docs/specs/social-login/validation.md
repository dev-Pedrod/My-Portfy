# Validation — #458 — Fundação do login social

- Back: suíte de integração do fluxo com provedor falso —
  cadastro verificado abre sessão e cria identidade; login repete
  sem duplicar; vínculo grava na conta da sessão; conflito de
  e-mail não cria sessão nem mescla; e-mail não verificado não
  confirma a conta; `state` errado/adulterado e cookie pendente
  adulterado falham; desvínculo do último meio de entrada é 422.
- Busca no código e nos logs de teste: nenhum token de provedor,
  código de autorização, `code_verifier` ou segredo persistido ou
  logado.
- `ArchitectureBoundaryTest` verde; quarentena sem entradas novas.
- Front: Vitest do card de contas conectadas (lista, conectar,
  desconectar, erro da guarda) e da mensagem de conflito no login.
- E2E: jornada `social-login.spec.ts` com provedor falso (@smoke).
- QA visual desktop/mobile da tela de Configurações: pendente de
  ambiente publicado após o merge (registrado no fechamento).

## Evidência do merge (#458, PR #491, 2026-12-23)

- CI verde nos três checks (Backend, Frontend, E2E smoke) com a
  jornada nova rodando na stack real (Postgres + Flyway). A
  jornada pegou e o PR corrigiu três problemas reais: colunas da
  entidade base faltando na V39 (`ddl-auto=validate` no Postgres;
  o H2 `create-drop` dos testes de integração não valida DDL),
  pós-login fora do feed e a sessão do front sem reconciliar o
  usuário salvo com o `/users/me` do cookie (login social é
  full-page: quem manda é a sessão, não o storage).
- Regras derivadas: skill `high-performance-persistence` regra 13
  (migration confere campo a campo com a entidade) e spec.md
  (pós-login é o feed).

## #459 — Google

- Adaptador OIDC sobre a porta da fundação, registrado só com
  `OAUTH_GOOGLE_CLIENT_ID`/`OAUTH_GOOGLE_CLIENT_SECRET` no
  ambiente (`@ConditionalOnProperty`); a troca ganhou o `nonce`
  da tentativa na assinatura (validação do ID token).
- ID token verificado sem dependência nova: assinatura RS256
  contra o JWKS do Google (cache + refresh por `kid` novo),
  emissor, audiência, expiração e nonce via JJWT.
- Testes: unidade do adaptador com dublês HTTP e chave RSA de
  teste (perfil, nonce divergente recusado, `email_verified`
  falso preservado) e integração do registro por env + redirect
  de autorização com PKCE/nonce/escopo.
- Verificação com conta Google real em dev: pendente das envs no
  Render (app OAuth de dev no Google Cloud, redirect URI
  `https://dev-myportfy.netlify.app/api/auth/oauth/google/callback`).

## #460 — GitHub

- Adaptador OAuth2 sem OIDC sobre a mesma porta, registrado só
  com `OAUTH_GITHUB_CLIENT_ID`/`OAUTH_GITHUB_CLIENT_SECRET` no
  ambiente. Autorização com PKCE S256 e escopo mínimo
  `read:user user:email` (sem nonce: não há ID token).
- O token de acesso vive só dentro da troca, para ler `/user` e
  `/user/emails` na API do GitHub. E-mail da conta = o primário:
  verificado confirma; não verificado cai na confirmação normal;
  sem primário, a troca é recusada e conta sem e-mail não nasce.
  Nome vazio cai para o login do GitHub.
- Testes: unidade com dublês HTTP (primário verificado, primário
  não verificado, sem primário recusado, nome→login) e integração
  do registro por env + redirect de autorização.
- Verificação com conta GitHub real em dev: pendente das envs no
  Render (OAuth App de dev, callback
  `https://dev-myportfy.netlify.app/api/auth/oauth/github/callback`).

## #461 — LinkedIn

- Adaptador OIDC sobre a mesma porta, registrado só com
  `OAUTH_LINKEDIN_CLIENT_ID`/`OAUTH_LINKEDIN_CLIENT_SECRET` no
  ambiente. Escopos `openid profile email` (legados
  `r_liteprofile`/`r_emailaddress` fora).
- O produto OIDC do LinkedIn não suporta PKCE: a autorização vai
  sem `code_challenge` e a troca se autentica com o client secret
  no servidor; state e nonce seguem valendo. O ID token é
  validado pelo verificador OIDC compartilhado
  (`OidcIdTokenVerifier`, extraído do verificador do Google, que
  passou a usá-lo com o prefixo de erros `google`) e o perfil vem
  do userinfo, com o `sub` conferido contra o do token.
- Testes: unidade com dublês HTTP e ID token assinado por chave
  de teste (perfil do userinfo, e-mail não verificado, nonce
  divergente recusado) e integração do registro por env +
  redirect de autorização.
- Verificação com conta LinkedIn real em dev: pendente das envs
  no Render (app de dev com Sign In with LinkedIn using OpenID
  Connect, redirect
  `https://dev-myportfy.netlify.app/api/auth/oauth/linkedin/callback`).
