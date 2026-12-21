[![logomp](https://user-images.githubusercontent.com/86006066/182833018-bcfe3bbb-2121-41cd-babb-27d23f43db31.svg)](https://dev-myportfy.netlify.app/)

Online platform for you to create your portfolio.

> Status: Developing ⚠️<br/>
> [![Netlify Status](https://api.netlify.com/api/v1/badges/e614ff05-ffac-4bbc-b65a-28829f98133e/deploy-status)](https://dev-myportfy.netlify.app/)
> [![CI](https://github.com/dev-Pedrod/My-Portfy/actions/workflows/ci.yml/badge.svg?branch=dev)](https://github.com/dev-Pedrod/My-Portfy/actions/workflows/ci.yml)

## Technologies

### Backend (`myportfy-backend`)
- Java 21
- Spring Boot 3.4 (Web, Data JPA, Security, Mail, Validation)
- JWT (jjwt 0.12) with httpOnly cookie + Bearer header
- PostgreSQL 16 + Flyway migrations (H2 on the `test` profile)
- Pluggable providers for images (Cloudinary free tier preferred,
  AWS S3 fallback) and email (Brevo preferred, Resend, then Google
  SMTP) — see [Providers](#providers-plug-and-play)
- Maven

### Frontend (`myportfy-frontend`)
- React 19 + TypeScript (strict)
- Vite
- Styled Components 6
- React Router 7
- Axios (credentials/cookie based auth)
- Vitest + Testing Library

## Features

- **New interface** in the project's identity (light background, mint green
  `#A0F3D0`/`#5CEBAE`, navy `#101522`, Montserrat/Open Sans, flat
  illustrations): home with a stronger hero and template previews, split
  login/sign-up screens with tabs, and a community feed with search, filter
  chips and post cards.
- **Per-user portfolio, persisted on the server**: each user gets an
  editable default portfolio (display name, headline, bio, photo, accent
  color, fonts and ordered sections — hero, about, projects, skills,
  experience, contact and custom sections with items). The **portfolio
  editor** (`/editor`) loads it from `GET /templates/me`, edits content,
  sections (show/hide, reorder, add/remove) and theme in a customization
  panel, and saves everything with `PUT /templates/me`. The public page
  `/:username` renders that user's real portfolio in read-only mode via
  `GET /templates/by-username/{username}`.
- **Authentication** with an httpOnly cookie, email confirmation and
  password reset.
- **Posts** with image upload, authorship checks and a community feed.
- **CI** on GitHub Actions: backend (Java 21, `./mvnw verify`) and frontend
  (Node 22, tests + build) on every push/PR to `master` and `dev`.

## Run

### With Docker (backend + database)

```bash
cd myportfy-backend
export POSTGRES_PASSWORD=change-me
export JWT_SECRET='a-long-random-secret-with-at-least-64-characters-0123456789'
docker compose up --build
```

The API starts on `http://localhost:8080` and PostgreSQL on `localhost:5432`.
Optional environment variables: `EMAIL`/`GMAIL_TOKEN` (Google SMTP app
password), `FRONT_BASE_URL` (CORS origin and email-link base, default
`http://localhost:5173`) and `COOKIE_SECURE` (`true` behind HTTPS).
Image upload uses Cloudinary when `CLOUDINARY_CLOUD_NAME`,
`CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` are set (preferred,
free tier — see [Image storage](#image-storage-cloudinary-free-s3-fallback)),
and falls back to S3 (`AWS_KEY_ID`, `AWS_SECRET_KEY`, `S3_BUCKET`,
`S3_REGION`) when they are not. On Render, fill them in the
dashboard; they are declared in `render.yaml`. With neither provider
configured, posts still publish without an image and the upload
endpoint returns `IMAGE_STORAGE_NOT_CONFIGURED`.

### Backend locally

Requires JDK 21.

```bash
cd myportfy-backend
export JWT_SECRET='a-long-random-secret-with-at-least-64-characters-0123456789'
export DATABASE_URL='jdbc:postgresql://localhost:5432/myportfy'
./mvnw spring-boot:run
```

- `dev` profile (default): PostgreSQL, schema managed by Flyway
  (`src/main/resources/db/migration`), Hibernate in `validate` mode.
  This is also the published Render environment (branch `dev`), not
  production. SQL logging stays off there; for local debugging run
  with `SHOW_SQL=true`.
- `test` profile: in-memory H2, console at
  [http://localhost:8080/h2-console/](http://localhost:8080/h2-console/)
  (only exposed on this profile). Run it with
  `APP_PROFILE=test ./mvnw spring-boot:run`.

Tests (integration tests for auth, post CRUD/authorship and image upload):

```bash
./mvnw test
```

### Frontend locally

Requires Node 22+.

```bash
cd myportfy-frontend
npm install
npm run dev
```

The app starts on `http://localhost:3000`. Copy `.env.example` to `.env` to
point `VITE_API_BASE_URL` to another API address (default
`http://localhost:8080`).

```bash
npm test        # Vitest
npm run build   # typecheck + production build
```

## Notes

- Authentication uses an httpOnly cookie (`myportfy_token`) set by the
  backend on login; the frontend never stores the token. If frontend and
  backend run on different sites in production, serve both over HTTPS and
  review the cookie `SameSite` policy.
- Public portfolio route: `/:username` renders that user's saved
  portfolio in read-only mode (`GET /templates/by-username/{username}`,
  public). Writing is owner-only: `GET`/`PUT /templates/me` always act on
  the authenticated user's portfolio. `GET /templates/:id` remains
  available for compatibility. The portfolio photo is set by URL in the
  editor; there is no dedicated photo upload endpoint yet.
- Rotate `JWT_SECRET` on deploy: older tokens are invalidated and users
  need to log in again.

## Deploy (free tier, branch `dev`)

Architecture: **Netlify** (frontend + `/api` proxy) → **Render** free web
service (backend Docker) → **Neon** Postgres free. The Netlify proxy keeps
the browser same-site with the API, so the httpOnly auth cookie stays
`SameSite=Lax` with `COOKIE_SECURE=true`. Every push to `dev` auto-deploys
both sides.

1. **Database (Neon)** — create a free project at
   [neon.tech](https://neon.tech) and copy the connection details.
2. **Backend (Render)** — at [render.com](https://render.com), create a
   Blueprint from this repo (`render.yaml`, branch `dev`, free plan) and fill
   the env vars in the dashboard: `JWT_SECRET` (long random value),
   `DATABASE_URL` as a JDBC URL
   (`jdbc:postgresql://<neon-host>/<db>?sslmode=require`),
   `SPRING_DATASOURCE_USERNAME` and `SPRING_DATASOURCE_PASSWORD` from Neon,
   plus `BREVO_API_KEY` and `EMAIL_FROM` for email (free account at
   [brevo.com](https://www.brevo.com), 300 emails/day, verified single
   sender — no domain needed) and the `CLOUDINARY_*` vars for image
   upload (see [Email in production](#email-in-production-brevo)).
   Health check:
   `GET /health`.
3. **Frontend (Netlify)** — import this repo, production branch `dev`;
   `netlify.toml` already sets base directory, build command, SPA fallback
   and the `/api/*` proxy to `https://myportfy-api.onrender.com` (update the
   host there if your Render service gets a different name).

Free-tier limits to expect: the Render service spins down after ~15 minutes
idle (first request takes up to ~1 minute to wake), 750 free instance
hours/month, and outbound SMTP ports are blocked on Render free — so Gmail
SMTP does not work there. Email therefore goes through an HTTPS API
(account confirmation / password reset), in this priority: **Brevo**
(`BREVO_API_KEY`), then **Resend** (`RESEND_API_KEY`), then Google SMTP,
which only works where SMTP ports are open (e.g. locally). Neon free:
1 GB storage and 100 CU-hours per project/month, compute scales to zero
after 5 idle minutes. Netlify free is credit-based (300 credits/month;
a production deploy costs 15).

## Observability (Grafana Cloud, optional)

Backend metrics (RED per route template, JVM, Hikari pool, Redis
cache, external providers, business counters) are collected with
Actuator + Micrometer and pushed over OTLP to Grafana Cloud every
60s, together with sampled traces (errors and slow requests always,
10% baseline) and a structured JSON request log correlated by
traceId — only when `GRAFANA_CLOUD_OTLP_ENDPOINT`,
`GRAFANA_CLOUD_INSTANCE_ID` and `GRAFANA_CLOUD_API_TOKEN` are set.
Without them nothing is exported and tracing stays off; no metrics
endpoint is exposed publicly. Dashboard JSON, alerts, the incident
runbook and the activation checklist live in
[docs/observability](docs/observability/README.md).

## Providers (plug-and-play)

Image storage and email delivery are **pluggable providers**: the
domain depends only on an interface, each provider is a Spring bean
that declares a priority and whether it is configured, and a selector
uses the first configured provider. Adding a provider means writing
one new class — no changes to the selector or the domain code.

| Concern | Interface | Providers (priority order) |
|---|---|---|
| Images | `ImageStorageProvider` | Cloudinary (10) → S3 (20) |
| Email | `EmailProvider` | Brevo (10) → Resend (20) → SMTP (30) |

Full design, diagrams and the step-by-step to add a provider:
[docs/architecture.md](docs/architecture.md).

## Image storage (Cloudinary free, S3 fallback)

Profile and post images go to **Cloudinary** when it is configured, and
to **S3** only as a fallback. With neither configured, posts still
publish without an image and the upload endpoint returns
`IMAGE_STORAGE_NOT_CONFIGURED`.

To enable Cloudinary (free plan):

1. Create a free account at [cloudinary.com](https://cloudinary.com).
2. On the dashboard, copy the **cloud name**, **API key** and **API
   secret**.
3. Set them where the backend runs — on Render, in the service's
   Environment tab (declared as `sync: false` in `render.yaml`, so they
   are never stored in git): `CLOUDINARY_CLOUD_NAME`,
   `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`. Never commit the API
   secret; uploads are signed server-side (SHA-1) with it.

Uploads are validated before storage (PNG/JPG/WebP, max 5MB) and the
saved URL already carries the delivery transformation
`f_auto,q_auto,w_1600,c_limit` (automatic format/quality, max width
1600px). Together with the frontend compressing the image before
upload, that keeps bandwidth and free-plan credits low; the original
file stays stored untouched. Deleting an image removes it from
whichever provider its saved URL points to.

S3 remains available as a fallback when the Cloudinary vars are empty:
fill `AWS_KEY_ID`, `AWS_SECRET_KEY`, `S3_BUCKET` and `S3_REGION`
instead (`S3_URL` is no longer read; the public URL comes from the
AWS SDK).

## Email in production (Brevo)

Account confirmation and password reset go through an HTTPS email API
(Render free blocks SMTP), in this priority: **Brevo** when
`BREVO_API_KEY` is set, then **Resend** when `RESEND_API_KEY` is set,
then Google SMTP.

Brevo is the preferred provider because its **free plan (300
emails/day)** lets you verify a **single sender** — for example a Gmail
address — and send to **any recipient without owning a domain**. (The
Resend fallback cannot do that: its default sender,
`onboarding@resend.dev`, is a test domain that only delivers to the
Resend account owner; Resend in production requires a verified domain
with SPF/DKIM DNS records.)

Sign-up is honest about deliverability: `POST /users` always creates
the account and returns `201` with `{"emailConfirmationSent": false}`
while the configured sender cannot deliver to any recipient (test
domain, invalid/missing sender, missing provider, or a send failure),
and `true` only when the email was actually sent from a deliverable
sender — e.g. Brevo configured with a verified sender.

To enable Brevo:

1. Create a free account at [brevo.com](https://www.brevo.com).
2. Verify your sender: **Settings → Senders & IP → Senders → Add a
   sender**, enter the name and email (e.g. your Gmail) and click the
   verification link Brevo emails to that address.
3. Generate an API key: **Settings → SMTP & API → API Keys → Generate
   a new API key**. Do **not** enable authorized-IP blocking for the
   key — the backend's outbound IPs (e.g. on Render) are not fixed, so
   sends would be rejected.
4. Set the env vars where the backend runs (on Render, in the
   service's Environment tab; declared as `sync: false` in
   `render.yaml`): `BREVO_API_KEY` with the key and `EMAIL_FROM` with
   the verified sender, as `My-Portfy <you@gmail.com>` or just the
   email. From then on, confirmation/reset emails reach any recipient
   and sign-up returns `emailConfirmationSent: true`.

## Images

### PC

![Home page](docs/images/home.png)

![Login page](docs/images/login.png)

![Sign up page](docs/images/signup.png)

![Feed with portfolio posts](docs/images/feed.png)

![Portfolio editor](docs/images/portfolio-editor.png)

### Mobile

<p align="center">
  <img alt="Home page on mobile" src="docs/images/home-mobile.png" width="260">
  <img alt="Login page on mobile" src="docs/images/login-mobile.png" width="260">
  <img alt="Feed on mobile" src="docs/images/feed-mobile.png" width="260">
</p>

---
By dev-Pedrod  [*See my Linkedin*](https://www.linkedin.com/in/pedrooliveiradev/)
