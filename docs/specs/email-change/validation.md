# Validation — E-mail sem paredão e troca de e-mail pendente (#1057)

## Back (local, MockMvc/H2 — sem servidor real)

- `UnconfirmedEmailAccessIntegrationTest`: conta não confirmada
  lê feed, post, comentários, perfil alheio, o próprio `/users/me`,
  categorias, busca e notificações (200) e não escreve (postar,
  comentar, reagir, seguir, editar perfil e foto de perfil = 403
  `EMAIL_NOT_CONFIRMED`); confirmar com a sessão aberta renova o
  cookie e libera a escrita sem novo login.
- `EmailChangeIntegrationTest`: fluxo sem confirmação conclui
  pelo token de confirmação (troca + confirma de uma vez); fluxo
  com confirmação exige a liberação antes (confirmar sem liberar
  não anda; liberar dispara o envio da confirmação — verificado
  no mock do `EmailService`); senha errada 422; e-mail em uso
  409 com a mensagem "Este e-mail já está em uso."; igual ao
  atual 422; inválido 422; cancelar limpa e permite recomeçar;
  token de outra finalidade ou expirado não conclui.
- `ProfilePutEmailIgnoredIntegrationTest`: `email` no payload do
  PUT é ignorado (o gravado não muda) e editar o perfil sem
  confirmação devolve 403.
- `AccountResponseContractTest`: `/users/me` com troca pendente e
  a resposta da abertura conferem com `contracts/user-me.keys` e
  `contracts/email-change.keys`.
- `EmailProviderSelectionTest`: o HTML do e-mail de confirmação
  carrega `https://dev-myportfy.netlify.app/confirmar-email/`.
- Suíte completa do back verde localmente, exceto os testes com
  servidor real (`RANDOM_PORT`), que só rodam no CI (loopback
  Java indisponível nesta VM — ver TOOLS.md).

## Front (local)

- Vitest: `EmailConfirmationNotice` (aviso com destino/spam e as
  duas ações; some com a conta confirmada; reenvio com
  sucesso/falha), `EmailChangeSection` (abrir a troca, destino
  mascarado da liberação, erro 409 no formulário, estado pendente
  com cancelar, etapa de confirmação sem confirmação),
  `ConfirmEmailPage` (sucesso e erro com saída), FeedPage e
  PublicProfilePage (conteúdo carrega com o aviso por cima; erro
  genérico preservado).
- `tsc --noEmit` (app e E2E) e Prettier limpos.

## E2E (só no CI — sem Docker local)

- `email-confirmation.spec.ts`: @smoke de navegação liberada com
  aviso + tentar postar; página de confirmação pelo link do
  Mailpit; troca sem confirmação pelo link do e-mail novo; troca
  com confirmação exigindo a liberação do antigo.
- `auth.spec.ts`: o link de confirmação cai na página do front
  ("E-mail confirmado!"), não mais no texto cru da API.

## Conferência manual devida (pós-merge, no ar)

- Conta de teste sem confirmação navegando no feed/perfil com o
  aviso; troca completa pelos e-mails reais do provedor de dev
  nos dois fluxos; página de confirmação pelo link real.
