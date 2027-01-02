# Spec — #1057 — Leitura liberada sem confirmação e troca de e-mail pendente

Conta com e-mail não confirmado ficava **presa**: o gate de
leitura (#600) devolvia 403 `EMAIL_NOT_CONFIRMED` para feed,
perfis, comentários, categorias e busca, e as telas mostravam só
o cartão "Você precisa confirmar seu e-mail" (#1052). Se o
e-mail do cadastro estava errado, não havia saída: não dava para
confirmar nem para corrigir. Esta spec substitui a parte da
#600/#917 que exigia confirmação para **ler** e cria a troca de
e-mail como fluxo próprio. Decisão do João em 2026-12-29.

## Regra nova de acesso

- **Leitura liberada sem confirmação**: conta logada sem e-mail
  confirmado lê tudo que uma conta confirmada lê — feed, perfis
  (inclusive o próprio), post aberto, comentários, reações,
  categorias, buscas e notificações. O filtro
  `EmailConfirmationGateFilter` sai; nenhuma rota de leitura
  consulta a confirmação.
- **Escrita continua exigindo confirmação** (403
  `EMAIL_NOT_CONFIRMED`, via `ConfirmedUser` ou checagem
  equivalente no caso de uso): publicar, comentar, reagir,
  seguir (lote), salvar favoritos, denunciar, subir imagens de
  post/comentário, **foto de perfil** (subir e remover) e
  **edição do perfil** (`PUT /users/me`). Exceções (não são
  escrita de conteúdo): a própria troca de e-mail, a troca de
  senha autenticada, o reenvio da confirmação, marcar
  notificações como lidas, bloquear/silenciar, o editor de
  portfólio e a exclusão da própria conta — esses já não eram
  barrados e não passam a ser.
- O front trata o 403 de escrita com o aviso de confirmação
  (filas de reação/seguir e o composer já fazem isso); nenhuma
  tela volta a ter estado bloqueante por confirmação.

## Aviso amigável (front)

- Componente único (`EmailConfirmationNotice`), reaproveitado no
  feed e no perfil público: aparece **por cima do conteúdo**,
  que carrega normalmente, quando `GET /users/me` diz
  `emailConfirmed = false`. Não bloqueia navegação nem leitura.
- Conteúdo: ilustração do envelope (a mesma das páginas de
  e-mail), o texto "Enviamos o link para **{email}** — confere
  também a caixa de spam", botão **Reenviar e-mail** (reenvio
  existente, com estado de enviado/erro) e botão **Trocar
  e-mail** (leva às Configurações, onde a troca mora, com o
  formulário da troca já aberto e rolado até ele: o link carrega
  a intenção em `?abrir=troca-email`, a seção consome o marcador
  uma única vez e o limpa da URL — #1071).
- Some sozinho quando a conta é confirmada: o componente lê o
  estado de `/users/me` pela query compartilhada, que revalida
  ao montar e ao focar a janela.

## Troca de e-mail (Configurações)

Troca **pendente**: nada muda até o fluxo terminar. Login,
avisos e recuperação seguem no e-mail atual; o casamento por
e-mail do login social passa a usar o e-mail novo quando a
troca vale. Vínculos sociais (`external_identity`) **não** são
tocados — o vínculo é com a conta, não com o e-mail.

- **Pedido**: `POST /users/me/email-change`
  `{newEmail, currentPassword}` — autenticado, **sem** exigir
  confirmação (é a exceção). Senha atual errada: 422
  `INVALID_CURRENT_PASSWORD` (nunca 401: fora do login, o front
  lê 401 como sessão expirada — #1072). Formato inválido: 422
  `EMAIL_INVALID`. Igual ao atual: 422 `EMAIL_SAME_AS_CURRENT`.
  E-mail de outra conta: 409 `EMAIL_TAKEN` ("Este e-mail já
  está em uso."). Pedido novo com troca já pendente **reinicia**
  o fluxo (substitui o pendente e invalida os tokens antigos).
- **Conta SEM confirmação**: o pedido envia direto o link de
  confirmação ao e-mail **novo**; clicar troca o e-mail e
  confirma a conta de uma vez. Sem etapa no e-mail antigo —
  ele nunca foi provado da pessoa.
- **Conta COM confirmação (Modelo B)**: o pedido envia o link
  de **liberação** ao e-mail **antigo**; só depois de liberado
  o link de **confirmação** vai ao e-mail **novo**; clicar
  nele é o que faz a troca valer. Sem a liberação, nenhuma
  confirmação é emitida.
- **Cancelar**: `POST /users/me/email-change/cancel` limpa o
  pendente e invalida os tokens da troca; idempotente (204
  mesmo sem pendente).
- **Estado mínimo**: `GET /users/me` expõe `pendingEmail` e
  `emailChangeStep` (`AWAITING_RELEASE` |
  `AWAITING_CONFIRMATION`), só quando há troca pendente
  (`NON_NULL`) — é o que a seção de e-mail das Configurações
  exibe, com o botão de cancelar. A resposta do POST devolve o
  mesmo estado + `destinationEmail` **mascarado** da etapa
  atual (para onde o link da etapa foi).
- **Tokens**: tabela de tokens existente, finalidades novas
  `EMAIL_CHANGE_RELEASE` e `EMAIL_CHANGE_CONFIRMATION` (token
  de um fluxo não vale em outro), uso único, validade de 1
  hora. Só o hash SHA-256 do token vai ao banco (#1119); o
  valor cru só existe no link. Links públicos:
  `GET /users/email-change/release?token=` e
  `GET /users/email-change/confirm?token=` — quem autentica é
  o token, como na confirmação e na reativação. Ao concluir,
  os demais tokens pendentes da troca e os de confirmação de
  conta do usuário são invalidados. Clicar na confirmação com
  a própria sessão aberta renova o access token na resposta
  (mesmo comportamento do `confirm-account`).
- **Migration V65**: `users.pending_email VARCHAR(255)` nulo.
  Sem `pending_email`, nenhuma troca pendente. Sem tabela nova.
- **Fora do `PUT /users/me`**: o campo `email` sai do DTO de
  edição e do `ProfileUpdater` — e-mail não muda mais por ali
  (nem com a conta não confirmada, que era o caminho da #997);
  a troca é só pelo fluxo. A tela de perfil mostra o e-mail
  como somente leitura.

## Páginas públicas dos links (front)

No padrão das páginas de confirmação/recuperação existentes
(`AuthLayout`, ilustração do envelope, estados
carregando/sucesso/erro, guarda contra chamada dupla):

- `/confirmar-email/:token` — **confirmação de conta**: o link
  do e-mail de confirmação passa a apontar para esta página
  (antes caía na API crua, que devolvia o texto `Confirmed!`
  ou JSON de erro). A página chama
  `GET /users/confirm-account?token=` por baixo — o endpoint
  **não muda**. Sucesso: ilustração + "E-mail confirmado!" +
  botão para o feed; erro: aviso de link inválido/expirado com
  saída para reenviar (logado) ou entrar.
- `/confirmar-troca-email/:token` — **liberação** da troca
  (Modelo B): chama o endpoint de liberação; sucesso avisa que
  o link de confirmação foi enviado ao novo e-mail.
- `/confirmar-novo-email/:token` — **confirmação final** da
  troca (os dois modelos): chama o endpoint de confirmação;
  sucesso avisa que o e-mail novo já vale.
- Os três primeiros segmentos entram em `ReservedUsernames`
  (back) e no espelho do front, como toda rota nova (#962).

## E-mails da troca

Builders novos no `AccountEmailHtml` (casca atual — a nova
casca visual é a #1058, fora desta issue): liberação ("Libere
a troca de e-mail", link para `/confirmar-troca-email/<token>`)
e confirmação do novo e-mail ("Confirme seu novo e-mail",
link para `/confirmar-novo-email/<token>`). O e-mail de
confirmação de conta mantém o builder e só muda o destino do
link, para `/confirmar-email/<token>`.

## Regressão

- Back (integração, `#1057`): leitura liberada sem confirmação
  (feed/perfil/comentários/categorias/busca 200) e escrita
  barrada (post, `PUT /users/me` e foto de perfil 403); troca
  sem confirmação concluindo pelo link do novo; troca
  confirmada exigindo a liberação do antigo antes da
  confirmação do novo; cancelar invalida os tokens; e-mail em
  uso recusado (409); senha errada (422).
- Front (Vitest): aviso exibido com o e-mail e os dois botões,
  some com a conta confirmada; seção de e-mail das
  Configurações (pedir, estado pendente por etapa, cancelar);
  páginas dos três links (sucesso/erro).
- E2E (Playwright): conta sem confirmação navega no feed e no
  próprio perfil com o aviso por cima; tentar postar mostra o
  aviso; troca sem confirmação conclui pelo link do Mailpit;
  troca com confirmação exige a liberação do antigo; link de
  confirmação de conta abre a página amigável; trocar e-mail
  pelo aviso abre as Configurações com o formulário aberto e
  visível na tela (#1071).
