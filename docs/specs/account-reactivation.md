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

- `POST /auth/reactivate?email=` (público, e-mail como query param):
  resposta **sempre genérica** (200), exista ou não conta desativada
  naquele e-mail — anti-enumeração, mesmo padrão do
  `forgot-password`. Só envia o e-mail quando há conta com
  `disabledAt` dentro da janela. Parâmetro ausente mantém a mesma
  resposta genérica.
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
- Rate limit: a rota fica fora do `RateLimitFilter`
  (`SKIPPED_PATHS`) e os tetos vivem no caso de uso — 10/h por IP e
  3/h por e-mail+IP, o padrão do forgot-password; o retorno segue o
  padrão das rotas de token. Parâmetro `token` ausente no retorno é
  400 `CONFIRMATION_TOKEN_INVALID`, nunca 500.

## Expurgo (job diário)

`AccountPurgeJob` (diário) anonimiza em lote as contas com
`disabledAt < now - 30d` ainda não expurgadas (marcador: prefixo
`removido-` no username):

- `username` → `removido-<8 primeiros do publicId>`
- `email` → `<publicId>@excluido.invalid`
- nome → "Conta excluída"; senha → hash inutilizável; avatar, bio e
  links limpos; `gender`, `gender_description` e `birth_date` limpos
  (a coluna `gender` entrou na lista pela #772)
- `external_identity` do usuário removida; follows dos dois lados removidos;
  template de portfólio e presets apagados
- posts já foram apagados na exclusão; comentários em posts de outros
  permanecem, atribuídos à conta anonimizada

Com isso, username, e-mail e (provedor, id do provedor) voltam ao cadastro.

## Reversão do engajamento na desativação — #833

Desativar não apaga os gestos da conta nos posts de outros (as linhas
ficam para a volta), mas eles **param de contar** enquanto a conta está
desativada — o mesmo princípio da #802, que já valia para
seguidores/seguindo:

- **Na desativação** (mesma transação de `UserService.delete`), as
  contribuições da conta são revertidas nos posts de outros:
  `reaction_count`, `comment_count` (só comentários vivos),
  `view_count`, `favorite_count` e `return_count` por contagem direta
  das linhas dela; o `engagement_score` perde a parcela da escada de
  profundidade da pessoa naquele post (`PostViewRepository`: reagiu 3 +
  comentou 4 + salvou 5, teto 12, + retorno teto 3, sobre a linha de
  `post_view`; sem a linha — expurgada pela retenção em post antigo —,
  a parcela é derivada dos gestos gravados, com retorno zero). O
  `reaction_count` dos comentários perde as reações dela. Os posts
  próprios são apagados na mesma transação e não entram na conta.
- **Superfícies vivas corrigem na leitura**, sem contabilidade: os
  tipos de reação acesos (post e comentário, em todas as projeções e
  no resumo do lote de reações) e o `reply_count` ignoram autores
  desativados; a mesma régua entra na visibilidade da raiz removida da
  #803, para não restar lápide com `reply_count = 0` sustentada só por
  resposta de desativado. Comentários da conta desativada continuam
  listados sem autor (desenho da #763 — não muda).
- **Na reativação**, só na transição real (a conta estava de fato
  desativada — leitura nativa por e-mail; conta ativa ou inexistente
  segue o no-op de hoje), as contribuições são **restauradas
  recomputando das linhas vigentes**, na transação do retorno:
  comentário apagado por terceiro durante a janela não volta a contar.
  Desativar → reativar → desativar reflete o estado vigente de cada
  momento, sem snapshot e sem acúmulo de erro.
- **Guarda contra subtração em dobro**: os caminhos de exclusão de
  comentário por terceiro (dono do post e moderação) pulam os deltas
  de contador e a ressincronização da flag quando o autor do
  comentário está desativado — a contribuição já foi revertida; sem a
  guarda, subtrairia de novo (a sincronização que falta para autor
  **ativo** na moderação é a #842, fora deste escopo).
- **Depois do expurgo, segue revertido**: o expurgo não restaura
  nada; as recalculações dele (reações apagadas, comentários-lápide)
  recaem sobre o estado já corrigido.
- **Saneamento do passivo (V56)**: quem já estava desativado quando a
  correção entrou não passa pela reversão — a migration V56 roda a
  mesma matemática uma única vez sobre as contas desativadas **dentro
  da janela de 30 dias** e ainda não anonimizadas (decisão do João,
  2026-12-26; conta anonimizada fica de fora). Resíduo consciente:
  contribuição cuja linha de `post_view` já tinha sido expurgada pela
  retenção (posts com +30 dias) antes da desativação não tem
  `return_count` recuperável e o `view_count` não é distinguível —
  fica contada, fora da janela de relevância do feed.

## Front

- Tela de login ganha a entrada "Reativar conta" → `/reativar-conta`
  (pública): formulário de e-mail com resposta genérica.
- `/reativar-conta/confirmar?token=`: chama o retorno e mostra sucesso
  (com atalho para entrar) ou erro (link expirado/usado).
- A cópia do diálogo de exclusão da #754 é: "Suas publicações serão
  apagadas e a conta, desativada. Você sai de todos os dispositivos
  e tem 30 dias para voltar pelo link que enviaremos ao seu e-mail;
  depois, a exclusão é definitiva." O cartão que abre o diálogo
  resume: "Excluir a conta apaga suas publicações e desativa seu
  perfil, e encerra suas sessões em todos os dispositivos. Você tem
  30 dias para voltar com o link que enviaremos ao seu e-mail;
  depois desse prazo, a exclusão é definitiva e seu @ e seu e-mail
  voltam a ficar disponíveis."

## Testes de aceite

- Pedido com e-mail de conta ativa ou inexistente: 200 genérico, nenhum
  e-mail/token.
- Pedido com conta desativada dentro da janela: token de 1h emitido e
  e-mail enviado; retorno com o token limpa `disabledAt` e o login volta a
  funcionar; reuso do token falha.
- Retorno depois da janela (ou com a conta já expurgada): falha.
- Job: conta com 31 dias é anonimizada (todos os campos) e o mesmo username
  e e-mail cadastram de novo; conta com 29 dias não é tocada; rodar o job
  duas vezes não muda a conta já expurgada.
- Exclusão dispara o e-mail com o prazo.
- Engajamento (#833, `DisabledEngagementReversalIntegrationTest`):
  desativar some com as contribuições da conta nos posts de outros
  (contadores, score, tipos, `reply_count`, reação em comentário) e
  reativar restaura; comentário apagado pelo dono do post durante a
  janela não subtrai em dobro nem ressuscita na volta; o segundo
  ciclo de desativação reflete o estado vigente.
