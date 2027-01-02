# Spec — #458 — Fundação do login social (identidade externa e contas conectadas)

Cadastro e login com provedores externos (Google, GitHub e
LinkedIn, um por vez nas issues seguintes), com segurança primeiro.
Esta issue entrega só a fundação, sem provedor real: tabela de
identidade externa, fluxo OAuth2 Authorization Code com PKCE S256
genérico no backend, contrato único de perfil externo, provedor
falso para testes/E2E e a tela de Contas conectadas.

Regras inegociáveis:

- Identidade é `(provider, provider_user_id)`, o id estável do
  provedor — nunca o e-mail. Tabela `external_identity` com
  `unique(provider, provider_user_id)` e `unique(provider, user_id)`.
- **Vínculo por e-mail só com prova dos dois lados** (decisão de
  2026-12-23, após o atrito no primeiro uso real): e-mail do
  provedor **verificado** + conta existente **confirmada** com o
  mesmo e-mail → vincula e entra direto. Fora isso, e-mail igual
  ao de uma conta existente é conflito: nada é mesclado; a pessoa
  entra pelo meio atual e vincula logada, em Configurações >
  Contas conectadas.
- Nenhum token de provedor chega ao navegador, é persistido ou é
  logado. O token é usado uma vez para ler o perfil e descartado.
  Log nunca carrega código de autorização, `code_verifier` ou
  segredo.
- `state` aleatório por tentativa, conferido no callback; PKCE
  S256 sempre; `nonce` gerado por tentativa e validado pelo
  adaptador OIDC de cada provedor (#459/#461).
- E-mail só confirma a conta quando o provedor declara o e-mail
  verificado; sem verificação, o cadastro cai no fluxo normal de
  confirmação por e-mail.
- Username sugerido do cadastro social segue a mesma régua do
  cadastro comum (#963): candidato válido pelo `NameValidator`
  (3–16, formato estrito) e fora de `ReservedUsernames`; base
  curta demais ou reservada avança para o sufixo numérico, como
  na colisão. A gravação (`ExternalUserRegistration`) confere a
  mesma régua e recusa candidato fora dela — nenhum caminho de
  criação de conta grava username inválido ou reservado.
- Nome completo do cadastro social segue a mesma régua do
  cadastro comum (#983): nome do provedor válido pelo
  `NameValidator` (2–55, letras e espaços) é gravado como veio;
  fora da régua (ponto, hífen, dígitos, mais de 55), é reescrito
  de forma determinística com os trechos de letras que ele tem;
  sem nome aproveitável, o nome sai do username sugerido; sem
  nada, cai em reserva fixa válida. A gravação
  (`ExternalUserRegistration`) confere a régua do nome também e
  recusa nome fora dela — nenhum caminho de criação de conta
  grava nome inválido, que era o que travava a edição de perfil
  da conta (a edição valida o nome em toda salvagem).
- Foto do provedor é baixada no backend, validada como qualquer
  upload e guardada como URL interna; falha na foto nunca bloqueia
  o cadastro, e login posterior não sobrescreve foto já trocada.
- Desvincular o último meio de entrada é recusado (conta sem senha
  e com um único vínculo não pode removê-lo).
- Início e callback têm rate limit por IP. O destino pós-login é
  interno e fixo: sem parâmetro de destino livre (sem open
  redirect). Sucesso de login/cadastro cai no **feed** — a mesma
  tela pós-login do login por senha; fluxo full-page (redirect)
  e fluxo client-side equivalente terminam na mesma tela.
- Provedor sem configuração (env) não aparece: nem na lista de
  provedores, nem na tela.

Ameaça (skill information-security): atacante com conta em um
provedor usando e-mail igual ao da vítima tenta herdar a conta
dela (fronteira: callback do provedor → criação/vínculo de conta);
atacante que rouba um `code` tenta trocá-lo sem o `code_verifier`
(fronteira: callback → troca do código); atacante forja `state`
para fixar a sessão da vítima na conta dele (fronteira: callback →
emissão de sessão). Os três são barrados por: nunca vincular por
e-mail sem a prova dos dois lados (verificado pelo provedor e
conta confirmada), PKCE S256 com verificador em cookie assinado e
`state` conferido contra o mesmo cookie.
