# Tasks — E-mail sem paredão e troca de e-mail pendente (#1057)

## Banco e domínio

- [x] Migration V65: `users.pending_email` (nullable)
- [x] `User.pendingEmail`
- [x] `TokenPurpose.EMAIL_CHANGE_RELEASE` e `EMAIL_CHANGE_CONFIRMATION`
- [x] `EmailChangeStep` (`AWAITING_RELEASE`, `AWAITING_CONFIRMATION`)

## Back — leitura livre e escrita barrada

- [x] Remover o `EmailConfirmationGateFilter` e o registro no
  `SecurityConfig`
- [x] Gate de escrita no `ProfileUpdater` (PUT /users/me)
- [x] Gate de escrita na foto de perfil (POST /users/picture e
  DELETE /users/delete-profile-picture) via `ConfirmedUser`

## Back — troca de e-mail

- [x] `EmailChangeRequest`/`EmailChangeResponse` (com máscara)
- [x] Caso de uso `EmailChange` (request/cancel/release/confirm)
- [x] Endpoints no `UserController` (2 autenticados + 2 públicos
  por token) e matchers públicos no `SecurityConfig`
- [x] `ConfirmationTokenService.requireValid/consume/
  invalidatePendingByPurpose/hasPendingToken` e a query de
  invalidação no repositório
- [x] Eventos + listener de e-mail (liberação e confirmação) e
  builders na casca atual (`AccountEmailHtml`,
  `AccountEmailSender`, `EmailService`)
- [x] `GET /users/me`: `pendingEmail` + `emailChangeStep`
  (projeção + derivação da etapa no `UserService.me`)
- [x] `email` fora de `UserMeUpdateRequest` e do ramo de troca
  do `ProfileUpdater`
- [x] Link de confirmação de conta apontando para a página do
  front (`/confirmar-email/<token>`)
- [x] Rotas novas reservadas em `ReservedUsernames` (back) e no
  espelho do front

## Contratos e testes do back

- [x] `contracts/user-me.keys` com os dois campos novos;
  `contracts/email-change.keys` novo; fixture do
  `AccountResponseContractTest` com troca pendente
- [x] `UnconfirmedEmailAccessIntegrationTest` (substitui o teste
  do gate de leitura): leituras 200 × escritas 403 e a jornada
  confirmar-com-a-sessão-aberta
- [x] `EmailChangeIntegrationTest`: os dois fluxos, senha errada,
  e-mail em uso/igual/inválido, cancelar e recomeçar, token de
  outra finalidade/expirado
- [x] `ProfilePutEmailIgnoredIntegrationTest` (substitui o teste
  da #997): e-mail no PUT ignorado; edição sem confirmação 403
- [x] `EmailProviderSelectionTest`: link de confirmação aponta
  para a página do front

## Front

- [x] `User` com `pendingEmail`/`emailChangeStep`
- [x] `EmailConfirmationNotice` amigável (destino, spam, Reenviar
  e-mail, Trocar e-mail; some ao confirmar)
- [x] FeedPage sem a derivação de erro do gate, com o aviso no
  topo da coluna; PublicProfilePage sem o ramo bloqueante, com o
  aviso na casca
- [x] `profile/api/user`: `requestEmailChange`/`cancelEmailChange`
  e hooks; `email` fora de `UpdateCurrentUserData`
- [x] `EmailChangeSection` nas Configurações (atual, trocar,
  estado pendente, cancelar)
- [x] ProfilePage sem e-mail no payload; campo sempre
  somente-leitura com a dica das Configurações; texto do
  `EmailConfirmationCard` no novo comportamento
- [x] `auth/api/auth`: `confirmAccount`/`releaseEmailChange`/
  `confirmEmailChange`
- [x] `TokenLanding` compartilhado + `ConfirmEmailPage`,
  `EmailChangeReleasePage`, `ConfirmNewEmailPage` e as 3 rotas

## E2E

- [x] `helpers.ts`: link de confirmação no formato novo e
  helpers dos links da troca (liberação e confirmação)
- [x] `auth.spec.ts`: sucesso da confirmação na página do front
- [x] `email-confirmation.spec.ts` reescrito: navegação liberada
  com aviso + tentar postar (@smoke), página de confirmação pelo
  link, troca sem confirmação, troca com liberação do antigo

## Spec

- [x] `docs/specs/email-change/` (spec, plan, tasks, validation)
- [x] `docs/specs/auth-email.md` atualizado (decisão de leitura
  revogada e registrada)
