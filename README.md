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
- AWS S3 (AWS SDK for Java v2)
- Google SMTP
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
- **Portfolio editor** with a toolbar, sections sidebar (show/hide and add
  sections), live preview and a customization panel (palette colors and
  Montserrat/Open Sans fonts applied in real time). Customization is
  currently preview-only; persisting each user's portfolio content on the
  server is the next step.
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
password), `AWS_KEY_ID`/`AWS_SECRET_KEY`/`S3_BUCKET`/`S3_REGION`/`S3_URL`
(image storage), `BASE_URL`, `FRONT_BASE_URL` (CORS origin, default
`http://localhost:5173`) and `COOKIE_SECURE` (`true` behind HTTPS).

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
- Public portfolio route: `/:username` renders the portfolio template in
  read-only mode. The API still resolves templates by numeric id
  (`GET /templates/:id`), so username-based data loading is pending a
  dedicated endpoint.
- Rotate `JWT_SECRET` on deploy: older tokens are invalidated and users
  need to log in again.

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
