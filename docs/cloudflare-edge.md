# Cloudflare na frente do My-Portfy — avaliação e decisão

## Decisão

**Adiar.** Não colocar Cloudflare agora. A proteção que falta hoje não é
volumétrica: é abuso de aplicação (credential stuffing distribuído, spam
por conta legítima, queima de cota em baixa taxa), e isso a borda não
resolve — continua na aplicação, onde já foi tratado (rate limit e
bulkhead, cotas de escrita, proteção de cotas do free tier, timeouts).
Reavaliar quando houver domínio próprio por outro motivo (SEO, marca,
e-mail) ou sinal real de ataque volumétrico nos dashboards.

Nenhuma compra foi feita nem deve ser feita sem aprovação explícita do
custo do domínio.

## Pré-condição: domínio próprio

Não dá para proxiar `onrender.com` nem o subdomínio do Netlify: a
Cloudflare só protege zona cujo DNS ela controla. Sem domínio próprio,
não há borda.

- Custo: registro de domínio (`.com.br` ou `.com`) é o único custo
  recorrente; o plano Cloudflare Free custa US$ 0 sem limite de
  requisições de WAF/rate limiting.
- Desenho de DNS quando houver domínio:
  - `www` (ou raiz) → front no Netlify, proxied.
  - `api` → back no Render, proxied, **ou** manter o proxy `/api` do
    Netlify e proxiar só o front. Front e API no mesmo domínio
    registrável deixam o cookie de sessão same-site e simplificam CORS
    e o caminho do cookie de refresh.
  - Registros de e-mail (SPF/DKIM/DMARC do Brevo) migram junto; erro
    aqui quebra entrega de e-mail, então validar antes de trocar o
    nameserver.

## O que o Free entrega (números)

- DDoS L3/L4/L7 sem medição, em todos os planos.
- WAF: Free Managed Ruleset (vulnerabilidades de alto impacto) e
  **5 custom rules**.
- Rate limiting: **1 regra**, contagem por IP, janela e bloqueio de
  **10 segundos**, condição por caminho. Para na rajada curta; não
  expressa limite por conta, por identificador nem janela de minutos —
  isso continua no limiter da aplicação.
- Bot Fight Mode liga/desliga para a zona inteira (sem granularidade).
- Turnstile: gratuito, desafios ilimitados, até 20 widgets por conta;
  funciona em qualquer hospedagem, **sem precisar da zona** — é o único
  item aproveitável hoje, direto nos formulários.
- Cache Rules: 10. Certificado de borda incluso.

## Como seria usado, se aprovado

1. **A regra única de rate limiting** nas rotas de autenticação
   (`/api/auth/*`), contando por IP; todo o resto segue no limiter da
   aplicação, que conhece conta e identificador.
2. **Origem exposta:** `myportfy-api.onrender.com` continua público e
   contorna a borda. Mitigação: a API rejeita requisição sem header
   secreto injetado pela Cloudflare (Transform Rule), com exceções
   explícitas para healthcheck do Render e para o monitoramento, que
   não passam pela borda. Sem isso, a borda é decorativa.
3. **Cache só de GET público sem cookie de sessão** (feed público,
   portfólio público), respeitando `Cache-Control`; resposta
   autenticada com `private, no-store` e regra de bypass quando houver
   cookie de sessão. Nunca cachear dado pessoal. Hoje o feed já tem
   cache Redis de 60s; o ganho da borda é absorver leitura anônima
   antes de acordar a instância free.
4. **Turnstile** em cadastro, forgot-password e reenvio de
   confirmação, com verificação no servidor. Impacto: fricção mínima
   para humano, mas exige testar acessibilidade (teclado, leitor de
   tela) e o fluxo quando o script é bloqueado.
5. **Testar atrás do proxy:** upload de imagem de 5 MB, cookie
   httpOnly de sessão e de refresh, login/logout, feed público e
   autenticado, healthcheck e deploy. IP real passa a vir de
   `CF-Connecting-IP`; o limiter atual já descarta saltos de proxies
   confiáveis do `X-Forwarded-For`, mas a lista de proxies confiáveis
   precisa incluir a Cloudflare para não agrupar todo mundo num IP só.

## O que a borda não resolve

- Credential stuffing distribuído (muitos IPs, poucas tentativas cada):
  a janela de 10s por IP não pega; defesa é limiter por identificador,
  bulkhead de BCrypt e, se escalar, Turnstile no login.
- Abuso por conta legítima (spam, fan-out de menções): cotas de escrita
  na aplicação.
- Queima de cota do free tier em baixa taxa: cache, orçamento de
  e-mail e alertas já implantados; tráfego lento e constante passa
  pela borda como tráfego legítimo.

## Riscos

- Troca de nameserver é o passo arriscado: DNS errado derruba front,
  API e e-mail ao mesmo tempo. Mitigar com TTL baixo antes da troca e
  conferência registro a registro.
- Bot Fight Mode pode desafiar cliente legítimo (monitoramento,
  preview, bots de busca) sem granularidade para exceção fina no Free.
- Header secreto mal configurado tranca a API inteira (503 para todo
  mundo) ou, pior, vaza em log e vira enfeite.
- Cache mal configurado serve dado pessoal de um usuário para outro;
  é o risco mais grave e exige teste específico com dois usuários.

## Rollback

Voltar o nameserver para o registrador (ou desligar o proxy, nuvem
cinza, registro a registro) restaura o caminho atual Netlify → Render
sem tocar em código, desde que os registros originais estejam
documentados antes da troca. TTL de 300s nas 24h anteriores limita a
janela de propagação. O header secreto na API deve nascer atrás de
flag/env, para desligar sem deploy.

## Gatilhos para reavaliar

- Domínio próprio comprado por SEO/marca/e-mail.
- Ataque volumétrico ou rajadas que saturem a instância free apesar do
  limiter da aplicação.
- Cadastro/forgot sofrendo abuso automatizado que o limiter não
  contém — nesse caso, Turnstile sozinho, sem esperar o domínio.
