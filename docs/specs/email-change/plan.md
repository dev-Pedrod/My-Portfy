# Plan — #1057 — Leitura liberada e troca de e-mail

## Back (`myportfy-backend`)

- `db/migration/V65__user_pending_email.sql`:
  `alter table _user add column pending_email varchar(255);`
- `account/domain/User.java`: campo `pendingEmail`.
- `account/domain/TokenPurpose.java`: `EMAIL_CHANGE_RELEASE`,
  `EMAIL_CHANGE_CONFIRMATION`.
- `account/domain/EmailChangeStep.java`: enum da etapa exibida
  (`AWAITING_RELEASE`, `AWAITING_CONFIRMATION`).
- Leitura liberada: remover `EmailConfirmationGateFilter` e o
  registro/comentário no `SecurityConfig`; os GETs públicos
  novos (`/users/email-change/release`,
  `/users/email-change/confirm`) entram em
  `PUBLIC_MATCHERS_GET`.
- Escrita auditada:
  - `ProfileUpdater`: exige e-mail confirmado no início da
    edição (`EmailNotConfirmedException`) e perde o ramo de
    troca de e-mail (some `EMAIL_CONFIRMED_IMMUTABLE` e a
    unicidade/formato de e-mail do PUT).
  - `UserMeUpdateRequest`: sem o campo `email`.
  - `UserController`: foto de perfil (subir/remover) passa por
    `ConfirmedUser.require()`.
- Troca (`account/application/EmailChange.java`): pedido
  (senha atual, formato, unicidade, igual-ao-atual), etapa por
  confirmação da conta, cancelamento idempotente, liberação e
  confirmação por token, derivação da etapa para exibição.
  Erros como exceções de domínio com código estável.
- `ConfirmationTokenService`: `requireValid(token, purpose)`
  sem consumir, `consume(token)` e invalidação de pendentes
  por finalidade (`ConfirmationTokenRepository` ganha a query
  genérica + a de existência de token pendente por finalidade).
- `UserService.me()`: projeção ganha `pendingEmail`; a etapa é
  derivada ali (1 leitura a mais na tabela de tokens, só com
  troca pendente) e gravada na resposta.
- `UserMeResponse`: campos `pendingEmail` e `emailChangeStep`
  (`NON_NULL`), construtor da projeção e `from` atualizados;
  contrato `user-me.keys` ganha as duas chaves.
- `account/api/request/EmailChangeRequest.java`
  (`newEmail`, `currentPassword`) e
  `account/api/response/EmailChangeResponse.java`
  (`pendingEmail`, `step`, `destinationEmail` mascarado) +
  contrato `email-change.keys`.
- `UserController`: `POST /users/me/email-change`,
  `POST /users/me/email-change/cancel`,
  `GET /users/email-change/release`,
  `GET /users/email-change/confirm` (com a renovação de
  sessão do `confirm-account`).
- E-mails: `AccountEmailHtml` ganha os builders da liberação e
  da confirmação do novo e-mail; `AccountEmailSender` ganha
  `sendEmailChangeRelease` (ao e-mail atual) e
  `sendEmailChangeConfirmation` (ao pendente), tokens de 1h;
  `EmailService` monta as URLs novas e muda
  `urlConfirmAccount` para `FRONT_BASE_URL + /confirmar-email/`.
- `ReservedUsernames`: `confirmar-email`,
  `confirmar-troca-email`, `confirmar-novo-email`.

## Front (`myportfy-frontend`)

- `shared/types/user.ts`: `pendingEmail` e `emailChangeStep`
  no `User`.
- `features/auth/components/EmailConfirmationNotice`: vira o
  aviso amigável — lê `GET /users/me` (query `currentUser`),
  some com `emailConfirmed`, mostra ilustração do envelope, o
  e-mail de destino, **Reenviar e-mail** e **Trocar e-mail**
  (link para `/settings`).
- `FeedPage`: some a derivação de erro `EMAIL_NOT_CONFIRMED`
  (erro de carga volta a ser único); o aviso entra no topo da
  coluna e se autoesconde.
- `PublicProfilePage`: some o ramo bloqueante do 403; o aviso
  entra na casca, acima do conteúdo.
- `ProfilePage`/`ProfileFormFields`: e-mail sempre somente
  leitura e fora do payload do PUT.
- `features/profile/api/user.ts`: `requestEmailChange` e
  `cancelEmailChange`; hooks em `useProfile.ts` invalidando a
  query `currentUser`.
- `features/profile/components/EmailChangeSection`: seção
  "E-mail" das Configurações (atual + status, formulário
  novo e-mail + senha atual, estado pendente por etapa com
  cancelar), montada no `SettingsPage`.
- `features/auth/api/auth.ts`: `confirmAccount`,
  `releaseEmailChange`, `confirmEmailChange`.
- Páginas públicas no padrão da `ReactivateConfirmPage`, com o
  miolo compartilhado em `features/auth/components/TokenLanding`:
  `ConfirmEmailPage` (`/confirmar-email/:token`),
  `EmailChangeReleasePage` (`/confirmar-troca-email/:token`),
  `ConfirmNewEmailPage` (`/confirmar-novo-email/:token`);
  rotas em `routes/index.tsx` e espelho
  `shared/lib/reserved-usernames.ts`.
- E2E: `e2e/email-confirmation.spec.ts` reescrito (navegação
  liberada + aviso, postar barrado, as duas trocas pelo
  Mailpit, página de confirmação); `e2e/helpers.ts` lê o link
  novo (`/confirmar-email/<token>`) e ganha o extrator de
  links da troca por destinatário.

## Testes

- Back: `UnconfirmedEmailReadGateIntegrationTest` vira
  `UnconfirmedEmailAccessIntegrationTest` (leitura 200 ×
  escrita 403, #1057); novo `EmailChangeIntegrationTest`;
  contrato `user-me` com a fixture de troca pendente e o
  contrato novo `email-change`; `EmailProviderSelectionTest`
  com o link novo da confirmação.
- Front: Vitest do aviso, da seção de e-mail e das páginas de
  token; ajustes nos testes do feed/perfil que esperavam o
  estado bloqueante.
- E2E só roda no CI (sem Docker local): as jornadas entram
  escritas e revisadas; o que as prova é o CI do PR.
