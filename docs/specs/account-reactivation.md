# Reativação de conta e expurgo — #763

## Problema

Excluir a conta hoje é um caminho sem volta silencioso: `UserService.delete`
apaga os posts, marca `disabledAt` e revoga as sessões, mas o username e o
e-mail ficam presos para sempre (o cadastro confere unicidade sobre todas as
linhas) e não existe caminho de retorno — o fluxo de reativação foi removido
em 2026-12-23 (commit `202ba315`, #496/#497) por falta de consumidor, não por
insegurança. O `TokenPurpose.ACCOUNT_REACTIVATION` ficou no enum, sem uso.

## Decisão (João, 2026-12-25)

1. **Janela de 30 dias**: excluída a conta, a pessoa tem 30 dias para voltar
   pelo link enviado por e-mail. A janela é derivada de `disabledAt + 30d`
   — **sem migration**.
2. **Depois dos 30 dias, exclusão definitiva com anonimização**: o job
   diário de expurgo reescreve a conta liberando **todos os campos únicos**
   (username, e-mail e vínculo OAuth). O `public_id` permanece como âncora
   interna (não é campo de cadastro).

## Reativação

- `POST /auth/reactivate` (público, corpo `{email}`): resposta **sempre
  genérica** (204), exista ou não conta desativada naquele e-mail —
  anti-enumeração, mesmo padrão do `forgot-password`. Só envia o e-mail
  quando há conta com `disabledAt` dentro da janela.
- O e-mail usa `ConfirmationTokenService` com propósito
  `ACCOUNT_REACTIVATION`, validade **1 hora**, uso único (o desenho removido
  em `202ba315`, revivido). O link aponta para a página do front
  `/reativar-conta/confirmar?token=...`, que chama o endpoint de retorno.
- `GET /users/reactivate-user?token=` (público): valida o token (propósito,
  validade, não usado) e limpa o `disabledAt`. Sessões revogadas na exclusão
  **não** voltam — a pessoa entra de novo com a senha. Token inválido,
  expirado ou de conta já expurgada responde o erro padrão de token.
- Ao excluir, a conta recebe um e-mail avisando do prazo de 30 dias e do
  caminho de volta.
- Rate limit: o pedido entra no bucket de autenticação do
  `RateLimitFilter`; o retorno segue o padrão das rotas de token.

## Expurgo (job diário)

`AccountPurgeJob` (diário) anonimiza em lote as contas com
`disabledAt < now - 30d` ainda não expurgadas (marcador: prefixo
`removido-` no username):

- `username` → `removido-<8 primeiros do publicId>`
- `email` → `<publicId>@excluido.invalid`
- nome → "Conta excluída"; senha → hash inutilizável; avatar, bio e links
  limpos
- `external_identity` do usuário removida; follows dos dois lados removidos;
  template de portfólio e presets apagados
- posts já foram apagados na exclusão; comentários em posts de outros
  permanecem, atribuídos à conta anonimizada

Com isso, username, e-mail e (provedor, id do provedor) voltam ao cadastro.

## Front

- Tela de login ganha a entrada "Reativar conta" → `/reativar-conta`
  (pública): formulário de e-mail com resposta genérica.
- `/reativar-conta/confirmar?token=`: chama o retorno e mostra sucesso
  (com atalho para entrar) ou erro (link expirado/usado).
- A cópia do diálogo de exclusão da #754 passa a: "Suas publicações são
  apagadas e seu perfil é desativado. Você tem 30 dias para voltar com o
  link que enviaremos ao seu e-mail; depois desse prazo, a exclusão é
  definitiva e seu @ e seu e-mail voltam a ficar disponíveis."

## Testes de aceite

- Pedido com e-mail de conta ativa ou inexistente: 204 genérico, nenhum
  e-mail/token.
- Pedido com conta desativada dentro da janela: token de 1h emitido e
  e-mail enviado; retorno com o token limpa `disabledAt` e o login volta a
  funcionar; reuso do token falha.
- Retorno depois da janela (ou com a conta já expurgada): falha.
- Job: conta com 31 dias é anonimizada (todos os campos) e o mesmo username
  e e-mail cadastram de novo; conta com 29 dias não é tocada; rodar o job
  duas vezes não muda a conta já expurgada.
- Exclusão dispara o e-mail com o prazo.
