# My-Portfy

Plataforma para criar seu portfólio e compartilhar o que você constrói: cada usuário tem um portfólio público editável e faz parte de uma comunidade com feed, publicações, comentários e reações.

**Aplicação:** https://dev-myportfy.netlify.app · **API:** https://myportfy-api.onrender.com

> Ambiente publicado a partir da branch `dev` — é o ambiente de desenvolvimento do projeto, não produção.

[![CI](https://github.com/dev-Pedrod/My-Portfy/actions/workflows/ci.yml/badge.svg?branch=dev)](https://github.com/dev-Pedrod/My-Portfy/actions/workflows/ci.yml)
[![Netlify Status](https://api.netlify.com/api/v1/badges/e614ff05-ffac-4bbc-b65a-28829f98133e/deploy-status)](https://dev-myportfy.netlify.app/)

## Telas

### Feed da comunidade

![Feed da comunidade](docs/images/feed.png)

### Publicação aberta, com comentários

![Publicação aberta com comentários](docs/images/post-detalhe.png)

### Portfólio público

![Portfólio público](docs/images/portfolio.png)

### No celular

<p align="center">
  <img alt="Feed no celular" src="docs/images/feed-mobile.png" width="260">
</p>

## O que dá para fazer

- **Portfólio público** em `/:username`, montado no editor visual (seções ordenáveis, tema, fontes e cores) e salvo no servidor.
- **Comunidade**: feed com ordenação por relevância ou recentes, publicações com texto e até 5 fotos (carrossel), busca e perfis públicos.
- **Comentários** em fio plano (resposta com menção ao autor), **reações** (❤️ ⚡ 👏 💡 😂), salvar publicações e seguir pessoas.
- **Notificações** de menções, respostas, reações e novos seguidores, com painel mobile em folha inferior.
- **Conta**: cadastro em etapas com confirmação de e-mail, recuperação de senha e **login social** (Google, GitHub e LinkedIn).
- **Moderação**: denúncia de conteúdo, fila de casos para administradores e ocultação automática por risco.
- Contador de **visualizações** por pessoas únicas, com visibilidade controlada pelo autor nas configurações do perfil.

## Stack e arquitetura

- **Front**: React 19 + TypeScript + Vite, styled-components, React Router e TanStack Query.
- **Back**: Java 21 + Spring Boot 3.4 (Web, Data JPA, Security, Validation), PostgreSQL + Flyway, Redis opcional como cache.
- **Infra do ambiente dev**: Netlify (front + proxy `/api`), Render (API em Docker) e Neon (PostgreSQL) — planos gratuitos.

O back é um **monolito modular por bounded context** (auth, portfólio, feed/engajamento, social, notificações, moderação, mídia), com a API devolvendo só o que cada tela usa (projeções enxutas, identificadores públicos em UUID e orçamento de consultas por endpoint). Imagens e e-mail são provedores plugáveis (Cloudinary → S3; Brevo → Resend → SMTP). O desenho completo está em [docs/architecture.md](docs/architecture.md).

## Estrutura do repositório

| Pasta | O que é |
|---|---|
| `myportfy-frontend/` | Aplicação React (páginas, features, testes Vitest e E2E Playwright) |
| `myportfy-backend/` | API Spring Boot (módulos por contexto, migrations Flyway, testes) |
| `docs/` | Arquitetura, deploy, observabilidade e guias |
| `docs/specs/` | Especificações por feature (constituição, spec, plano, tarefas e validação) |

## Para rodar localmente

Pré-requisitos, variáveis de ambiente, perfis, testes e deploy estão no **[guia de configuração](docs/guia-de-configuracao.md)**.

## Documentos

- [Arquitetura](docs/architecture.md) — módulos, provedores e decisões de desenho
- [Guia de configuração](docs/guia-de-configuracao.md) — subir o projeto do zero
- [Deploy](docs/deploy.md) — como o ambiente publicado é montado
- [E2E](docs/e2e.md) — a stack e as suítes Playwright
- [Observabilidade](docs/observability/README.md) — métricas, traces e alertas no Grafana Cloud
- [Especificações](docs/specs/) — SDD por feature
- [Como contribuir](CONTRIBUTING.md): fluxo de contribuição, labels de status e portões de qualidade

---
Por [dev-Pedrod](https://github.com/dev-Pedrod) · [LinkedIn](https://www.linkedin.com/in/pedrooliveiradev/)
