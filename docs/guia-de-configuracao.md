# Guia de configuração

Como subir o My-Portfy do zero: pré-requisitos, variáveis de ambiente, execução local, testes e um resumo do deploy. Para a apresentação do projeto, veja o [README](../README.md); para o desenho do sistema, [architecture.md](architecture.md).

## Pré-requisitos

- **Java 21** (JDK) — o back compila e roda em 21.
- **Node 22** e npm — o front e as suítes E2E.
- **PostgreSQL 16** acessível (local, remoto ou via Docker) — o perfil padrão usa Postgres de verdade; o perfil `test` usa H2 em memória.
- **Docker (opcional)** — para a stack completa de E2E (`docker compose` sobe back, front e banco isolados) e para o atalho back+banco descrito abaixo.

## Variáveis de ambiente

Nenhum segredo vive no repositório. Localmente, exporte as variáveis no shell (ou use o painel do provedor em deploy); no Render, elas são declaradas em `render.yaml` com `sync: false` e preenchidas no painel do serviço.

### Banco e aplicação

| Variável | Para quê |
|---|---|
| `DATABASE_URL` | URL JDBC do PostgreSQL (`jdbc:postgresql://<host>/<db>?sslmode=require` em nuvem) |
| `SPRING_DATASOURCE_USERNAME` / `SPRING_DATASOURCE_PASSWORD` | Credenciais do banco quando não vão embutidas na URL |
| `APP_PROFILE` | Perfil Spring: `dev` (padrão, Postgres + Flyway) ou `test` (H2 em memória) |
| `SHOW_SQL` | `true` liga o log de SQL (só para depuração local) |

### Autenticação e cookies

| Variável | Para quê |
|---|---|
| `JWT_SECRET` | Segredo de assinatura dos tokens (valor longo e aleatório; trocar invalida as sessões) |
| `COOKIE_SECURE` | `true` atrás de HTTPS |
| `COOKIE_SAMESITE` / `COOKIE_REFRESH_PATH` | Política e caminho do cookie de refresh |
| `FRONT_BASE_URL` | Origem do front (CORS e base dos links de e-mail) |

### Login social (OAuth)

Um provedor só entra no ar quando o par id/segredo dele está preenchido; os demais seguem desligados sem erro.

| Variável | Para quê |
|---|---|
| `OAUTH_GOOGLE_CLIENT_ID` / `OAUTH_GOOGLE_CLIENT_SECRET` | Login com Google |
| `OAUTH_GITHUB_CLIENT_ID` / `OAUTH_GITHUB_CLIENT_SECRET` | Login com GitHub |
| `OAUTH_LINKEDIN_CLIENT_ID` / `OAUTH_LINKEDIN_CLIENT_SECRET` | Login com LinkedIn |
| `OAUTH_PUBLIC_BASE_URL` / `OAUTH_FRONTEND_BASE_URL` | Base pública da API (callback) e destino pós-login |
| `OAUTH_PENDING_COOKIE_PATH` | Caminho do cookie do vínculo pendente |

### E-mail

A entrega tenta os provedores nesta ordem: **Brevo → Resend → SMTP**. Sem nenhum configurado, o sistema sobe e funciona — só não envia e-mail (o cadastro informa `emailConfirmationSent: false`).

| Variável | Para quê |
|---|---|
| `BREVO_API_KEY` | Chave da API do Brevo (preferido: 300 e-mails/dia no plano gratuito) |
| `BREVO_NOTIFICATION_TEMPLATE_ID` | Template transacional das notificações (opcional) |
| `RESEND_API_KEY` | Chave do Resend (fallback) |
| `SPRING_MAIL_HOST` / `SPRING_MAIL_PORT` / `SPRING_MAIL_USERNAME` / `SPRING_MAIL_PASSWORD` | Servidor SMTP genérico, fallback final (só onde a porta SMTP é aberta; sem host, o SMTP nem entra na escada e nenhum servidor é assumido; sem `SPRING_MAIL_PORT`, a porta de submissão 587 é assumida — informe a porta se o seu servidor usar outra) |
| `EMAIL_FROM` | Remetente exibido (`Nome <email>`) |

### Imagens

Provedores em ordem: **Cloudinary → S3**. Sem nenhum, as publicações saem sem imagem e o upload responde `IMAGE_STORAGE_NOT_CONFIGURED`.

| Variável | Para quê |
|---|---|
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | Conta do Cloudinary (preferido) |
| `AWS_KEY_ID` / `AWS_SECRET_KEY` / `S3_BUCKET` / `S3_REGION` | Bucket S3 (fallback) |

### Cache, borda e observabilidade (opcionais)

| Variável | Para quê |
|---|---|
| `REDIS_URL` | Liga o cache distribuído (Upstash no ambiente dev); sem ela, o cache é em memória e o sistema sobe igual |
| `EDGE_PROXY_SECRET` | Segredo compartilhado do proxy de borda — requisições diretas à API sem a assinatura do proxy são recusadas (ver [edge-proxy.md](edge-proxy.md)) |
| `RATE_LIMIT_TRUSTED_PROXIES` | Proxies confiáveis para o rate limit por IP |
| `MODERATION_AUTO_HIDE_ENABLED` | Liga/desliga a ocultação automática por risco na moderação |
| `GRAFANA_CLOUD_OTLP_ENDPOINT` / `GRAFANA_CLOUD_INSTANCE_ID` / `GRAFANA_CLOUD_API_TOKEN` | Exportação OTLP de métricas/traces/logs ao Grafana Cloud; sem elas, nada é exportado (ver [observability/README.md](observability/README.md)) |

### Front

| Variável | Para quê |
|---|---|
| `VITE_API_BASE_URL` | Endereço da API (padrão `http://localhost:8080`; copie `.env.example` para `.env`) |

## Rodando localmente

### Back + banco com Docker

```bash
cd myportfy-backend
export POSTGRES_PASSWORD=change-me
export JWT_SECRET='um-segredo-longo-e-aleatorio-com-pelo-menos-64-caracteres-0123456789'
docker compose up --build
```

A API sobe em `http://localhost:8080` e o PostgreSQL em `localhost:5432`.

### Back direto (JDK)

```bash
cd myportfy-backend
export JWT_SECRET='um-segredo-longo-e-aleatorio-com-pelo-menos-64-caracteres-0123456789'
export DATABASE_URL='jdbc:postgresql://localhost:5432/myportfy'
./mvnw spring-boot:run
```

- Perfil `dev` (padrão): PostgreSQL, schema gerido pelo Flyway (`src/main/resources/db/migration`), Hibernate em modo `validate`.
- Perfil `test`: H2 em memória, com console em `http://localhost:8080/h2-console/` (só nesse perfil): `APP_PROFILE=test ./mvnw spring-boot:run`.

### Front

```bash
cd myportfy-frontend
npm install
npm run dev
```

O app sobe em `http://localhost:3000` e conversa com a API de `VITE_API_BASE_URL`.

## Testes

```bash
# Back: unidade + integração (perfil test, H2)
cd myportfy-backend && ./mvnw test

# Front: unidade e componentes (Vitest + Testing Library)
cd myportfy-frontend && npm test

# Front: checagem de tipos + build
npm run build

# E2E (Playwright): stack isolada via Docker Compose
npm run e2e:smoke       # jornadas @smoke
npm run e2e             # suíte completa — ver docs/e2e.md
```

O CI (GitHub Actions) roda back, front e o smoke E2E a cada push e PR para `dev` e `master`, e nada mergeia com check vermelho.

## Deploy (resumo)

O ambiente publicado (branch `dev`) é montado com planos gratuitos — o passo a passo está em [deploy.md](deploy.md):

- **Neon** — PostgreSQL (sa-east-1), com compute que dorme após 5 minutos ociosos.
- **Render** — a API em Docker a partir do `render.yaml`; dorme após ~15 minutos sem acesso (a primeira requisição acorda em ~1 minuto). Os tempos de banco estão em [database-timeouts.md](database-timeouts.md) e os ajustes de JVM do plano gratuito em [jvm-render.md](jvm-render.md).
- **Netlify** — o front a partir do `netlify.toml`, com o proxy `/api/*` para a API, mantendo o navegador no mesmo site para o cookie de autenticação.

Limites e cotas dos planos gratuitos estão consolidados em [free-tier-quotas.md](free-tier-quotas.md).
