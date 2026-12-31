# Testes E2E com Playwright

Rede de regressão determinística de ponta a ponta. Unitário e
integração cobrem regra e query; o E2E cobre as jornadas críticas do
usuário. Seletor sempre por papel e texto acessível
(`getByRole`/`getByLabel`/`getByText`), nunca por classe CSS. Bots no
ambiente publicado continuam como exploração e presença, não como
portão de merge.

## Stack descartável

`docker-compose.e2e.yml` sobe tudo local e descartável:

| Serviço    | O quê                                                                                             |
| ---------- | ------------------------------------------------------------------------------------------------- |
| `frontend` | Build do front servido em `http://localhost:3000`, com proxy `/api` para o back (como na Netlify) |
| `backend`  | Back em `http://localhost:8080`, perfis `dev,e2e`                                                 |
| `db`       | Postgres 16 em tmpfs (sem volume: derrubou, sumiu)                                                |
| `mailpit`  | Stub SMTP + caixa de entrada em `http://localhost:8025`                                           |
| `turnstile-stub` | Dublê local do siteverify do Turnstile (`e2e-stubs/turnstile`), só na rede do compose        |

Provedores externos não gastam cota real: e-mail vai para o Mailpit,
imagem usa o `E2eImageStorageProvider` (perfil `e2e`, URL local
determinística) e a verificação anti-robô vai para o dublê local do
siteverify: o back aponta `TURNSTILE_SITEVERIFY_URL` para o
`turnstile-stub`, que confere a secret de teste oficial e aprova
qualquer token com ela, como o siteverify real faz com essa secret.
Sem o dublê, cada cadastro e recuperação da suíte pagava uma chamada
HTTPS real e síncrona à Cloudflare. Limites de abuso (rate
limit/cotas) sobem só neste ambiente, porque a suíte cria dezenas de
contas do mesmo IP.

## Rodar local

```bash
docker compose -f docker-compose.e2e.yml up --build --wait
cd myportfy-frontend
npm ci
npx playwright install chromium   # uma vez
npm run e2e:smoke                 # jornadas @smoke (orçamento: 5 min)
npm run e2e                       # suíte completa (desktop + mobile)
npm run e2e:report                # relatório HTML da última execução
docker compose -f docker-compose.e2e.yml down -v
```

Variáveis opcionais: `E2E_BASE_URL`, `E2E_API_URL`,
`E2E_MAILPIT_URL` (padrões são as portas do compose).

## Como a suíte se organiza

- `e2e/auth.setup.ts` — seed determinístico: usuário `e2eseed`
  confirmado pelo Mailpit + publicação semente, e o estado de
  autenticação salvo em `e2e/.auth/user.json`, reaproveitado pelos
  projetos desktop/mobile (sem login completo em cada teste).
- Isolamento: teste que muta dados cria o próprio usuário
  descartável (`createConfirmedUser` em `e2e/helpers.ts`, username
  único, e-mail confirmado pelo stub). Nenhum teste depende de outro
  nem da ordem; o semente é só leitura.
- Jornadas: `auth.spec.ts` (cadastro, confirmação pelo e-mail do
  stub, login, logout, renovação de sessão), `feed.spec.ts` (feed
  público, criar/editar/excluir, reagir, comentar, responder em
  thread, menção e hashtag), `portfolio.spec.ts` (editor: alterar,
  salvar, recarregar, público igual ao preview),
  `search-notifications.spec.ts` (busca de usuário/post/portfólio,
  notificação com deep link) e `visual.spec.ts` (regressão visual +
  axe).
- Dois ritmos: smoke (`@smoke`) em todo PR no `ci.yml`, com
  orçamento de 5 minutos medido no log do job; suíte completa no
  `e2e-nightly.yml` (03:00 America/Sao_Paulo + manual), com
  relatório como artefato.
- Trace, screenshot e vídeo só em falha (`retain-on-failure` no
  `playwright.config.ts`), anexados como artefato do job.

## Regressão visual e acessibilidade

Telas-chave estáveis (home, login, portfólio público do semente) são
comparadas pixel a pixel em desktop e mobile. As baselines ficam em
`e2e/visual-baselines/<projeto>-<tela>.png.b64` (PNG em base64,
texto versionável) com tolerância de 1,5% dos pixels para
antialiasing. Feed entra no axe, não no screenshot, porque o
conteúdo varia. Axe roda nas páginas principais e falha com qualquer
violação crítica.

Mudança visual intencional: regenere, revise o diff e commite junto.

```bash
UPDATE_VISUAL_BASELINES=1 npm run e2e -- e2e/visual.spec.ts
```

## Adicionar uma jornada nova

Toda feature ou mudança de UI nasce com a jornada E2E no mesmo PR
(seguir/feed Seguindo, relevância, favoritar, bloquear/silenciar,
denunciar, perfil público etc., quando entrarem). Regras:

1. Um arquivo por área em `e2e/` (ou teste novo no arquivo da área).
2. Dados próprios via `createConfirmedUser`/`createPostViaApi`;
   nunca depender do semente para mutar, nem de outro teste.
3. Seletor por papel/texto acessível. Se a tela não tem nome
   acessível, corrija a tela (é bug de acessibilidade), não o teste.
4. Asserção no resultado que o usuário vê, com `expect` do
   Playwright (auto-wait), sem `sleep` fixo.
5. Jornada crítica e rápida ganha `@smoke` no título; o resto roda
   na suíte completa noturna.

## Depurar uma falha

1. Baixe o artefato do job (`e2e-smoke-report`/`e2e-nightly-report`)
   e abra o relatório HTML: cada falha tem trace, screenshot e
   vídeo.
2. Trace local: `npx playwright show-trace test-results/<teste>/trace.zip`.
3. Reproduzir local: suba o compose e rode só o teste com
   `npm run e2e -- e2e/<arquivo>.spec.ts -g "<título>" --headed`
   (ou `--ui` para o modo interativo).
4. Logs da stack no CI saem no passo "Stack logs on failure"; local,
   `docker compose -f docker-compose.e2e.yml logs backend`.

## Estabilidade e quarentena

A suíte tem um retry no CI para soluço de infra. Teste que só passa
no retry aparece como _flaky_ no relatório: isso é defeito, não
ruído. Teste instável entra em quarentena documentada — `test.fixme`
com comentário ligando a issue que investiga a causa — em vez de
retry infinito ou `sleep`. Quarentena sem issue e sem dono não entra.

## Prova de que o portão funciona

Quebrar uma jornada de propósito numa branch de prova (ex.: trocar o
texto do botão "Publicar" ou o destino do login) faz o job
`E2E smoke` falhar com trace anexado no artefato. Se um dia o smoke
passar com a jornada quebrada, o portão está furado e isso é bug da
suíte, com prioridade de correção.

## Smoke pós-publicação (ambiente real, #630)

A suíte do CI roda contra a stack descartável — ela nunca vê a
combinação que o usuário usa depois do merge (back novo × front
ainda antigo, na janela entre os dois deploys). A suíte
`e2e-live/smoke.spec.ts`, com a config `playwright.live.config.ts`,
roda contra o ambiente dev publicado
(`https://dev-myportfy.netlify.app`, sobrescrevível por
`SMOKE_BASE_URL`):

```bash
npx playwright test -c playwright.live.config.ts
```

Jornadas públicas (login renderiza, portfólio público abre) rodam
sempre. As autenticadas (feed, detalhe com comentários, publicar e
apagar) exigem `SMOKE_USERNAME`/`SMOKE_PASSWORD` de uma conta
dedicada de smoke no ambiente — sem as variáveis, são puladas, e a
rotina de monitoramento alerta nessa condição também. A rotina roda
a suíte a cada 30 minutos e alerta só na transição (passou a falhar
/ voltou a passar), sem repetir o mesmo alerta.
