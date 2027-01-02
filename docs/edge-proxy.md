# Borda Netlify → Render: segredo do signed proxy

## Problema

O rate limit resolve o IP do cliente descartando os saltos dos
proxies confiáveis do `X-Forwarded-For`
(`RATE_LIMIT_TRUSTED_PROXIES=2`: proxy `/api` da Netlify +
balanceador do Render). Atrás da Netlify isso é correto e variar o
trecho inventado do header não escapa do limite. Mas a origem no
Render é acessível direto, atrás de 1 proxy só: nesse caminho o
penúltimo salto da cadeia é fornecível pelo próprio cliente, que
troca o IP do rate limit à vontade nas rotas públicas (login,
cadastro, recuperação de senha).

Baixar `RATE_LIMIT_TRUSTED_PROXIES` para `1` não é a correção:
todo o tráfego legítimo passaria a compartilhar o IP de egress da
Netlify e um usuário abusivo derrubaria o limite de todos.

## Correção

Só aceitar tráfego que comprovadamente passou pela Netlify, via
**signed proxy** da Netlify — o mecanismo suportado para injetar
prova de borda sem vazar segredo no repositório:

- A Netlify não interpola variável de ambiente em header literal de
  redirect (`headers = {X-Edge-Secret = "..."}` exigiria o valor no
  `netlify.toml`, ou seja, segredo versionado). Por isso não há
  header secreto literal.
- Com `signed = "EDGE_PROXY_SECRET"` no redirect `/api/*`, a
  Netlify assina cada request proxeado com o segredo guardado nas
  envs do site e envia o header `x-nf-sign`: um JWS HS256 com
  `iss=netlify` e `exp` curto. O segredo em si nunca trafega.
- O backend (`EdgeProxyFilter`) valida a assinatura em tempo
  constante (`MessageDigest.isEqual`), o `iss` e o `exp`, e
  rejeita o resto com `403 EDGE_PROXY_REQUIRED`. Com a origem
  fechada, `RATE_LIMIT_TRUSTED_PROXIES=2` volta a ser verdade para
  todo o tráfego aceito.
- Isenção única: `GET`/`HEAD /health` e `/actuator/health`, porque
  o health check do Render chama a origem direto.
- **Pré-requisito: o proxy `/api` vive só no `netlify.toml`.** Um
  arquivo `_redirects` no diretório publicado (`public/`) tem
  precedência sobre o `netlify.toml` na Netlify e o formato dele
  não suporta `signed`: uma regra `/api/*` duplicada lá captura o
  tráfego **sem assinar** e a ativação falha com `403` em tudo o
  que passa pela borda (foi a causa da primeira tentativa de
  ativação, em 2026-12-22: o `_redirects` legado duplicava o proxy
  e o fallback de SPA do `netlify.toml` e foi removido).
- Links de confirmação/reativação de e-mail apontam para o domínio
  público do front (`FRONT_BASE_URL` + `/api/users/...`), sem expor
  a URL direta da origem. A env `BASE_URL` deixou de existir.

## Estado atual: validação ATIVA (desde 2026-12-22)

O segredo está cadastrado nos dois lados (Netlify, escopo Runtime,
e Render) e a linha `signed` do `netlify.toml` está ativa: o
tráfego via `/api` passa assinado e o acesso direto à origem é
rejeitado com `403 EDGE_PROXY_REQUIRED` (verificado em
2026-12-22, inclusive com `X-Forwarded-For` forjado; `/health`
direto continua `200`). Sem `EDGE_PROXY_SECRET` no backend, o
filtro é transparente — é esse o mecanismo de rollback abaixo.

## Ativação (ordem obrigatória)

O mesmo segredo vai nos dois lados. Gere um valor aleatório forte
(ex.: `openssl rand -hex 32`) e guarde no cofre de senhas; ele
nunca entra em commit, issue ou chat.

1. **Netlify primeiro (ainda sem efeito no backend).** No site
   `dev-myportfy`: Project configuration → Environment variables →
   Add a variable: chave `EDGE_PROXY_SECRET`, valor = segredo
   gerado, marcado como secreto, com escopo incluindo **Runtime**
   (é o escopo que o signed proxy enxerga; env declarada no
   `netlify.toml` não serve, ela só tem escopo de build).
2. **Ativar a assinatura.** Descomentar a linha
   `# signed = "EDGE_PROXY_SECRET"` do redirect `/api/*` no
   `netlify.toml`, mergear na `dev` e esperar o deploy da Netlify.
   Conferir que o site e a API via `/api` continuam respondendo
   (o backend ainda ignora a assinatura nesta etapa). Deploy
   previews do mesmo site também assinam (mesma env), então o
   `/api` dos previews continua funcionando depois da ativação.
3. **Render por último (liga a rejeição).** No serviço
   `myportfy-api`: Environment → adicionar `EDGE_PROXY_SECRET` com
   **o mesmo valor** do passo 1 e salvar (dispara redeploy). A env
   já está declarada no `render.yaml` com `sync: false`.
4. **Verificar.**
   - Via borda: abrir o site e usar o feed/login normalmente
     (requests `/api/...` com `x-nf-sign` válido passam).
   - Direto na origem: `curl -i https://myportfy-api.onrender.com/posts`
     deve responder `403` com código `EDGE_PROXY_REQUIRED`, mesmo
     forjando `X-Forwarded-For`.
   - Health: `curl -i https://myportfy-api.onrender.com/health`
     continua `200` (é o health check do Render).

Não inverta os passos 2 e 3: se o backend passar a exigir a
assinatura antes de a Netlify assinar, todo o tráfego via `/api` é
rejeitado e o site fica sem API.

## Rollback

Remover (ou esvaziar) `EDGE_PROXY_SECRET` no Render e redeployar:
o filtro volta a ser transparente na hora, sem mexer na Netlify.
Para desligar de vez, remover também a linha `signed` do
`netlify.toml` e a env do site.

## Rotação do segredo

Gerar um valor novo e repetir a ativação na mesma ordem (Netlify →
deploy do front → Render). Entre o deploy da Netlify e o redeploy
do Render há uma janela em que a assinatura nova não confere com o
segredo antigo do backend; para rotação sem janela, esvazie antes
a env do Render (validação desligada), troque os dois lados e
reative pelo passo 3.
