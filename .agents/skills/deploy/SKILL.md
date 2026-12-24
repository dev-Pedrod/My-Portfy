---
name: deploy
description: Deploy e diagnóstico do My-Portfy (Netlify + Render + Neon).
---

# Deploy

- Push na `dev` dispara auto-deploy: Netlify (front + proxy `/api`)
  e Render (back Docker). Banco: Postgres do ambiente publicado
  (host no Render, Oregon — confirmado no log do deploy de
  2026-12-24; documentos antigos citam Neon, estão defasados).
- Saúde: `GET https://dev-myportfy.netlify.app/api/health` →
  `{"status":"UP"}`. Render free dorme após ~15 min: primeira
  chamada pode levar 1–2 min e o proxy pode dar 502 — acorde e
  tente de novo antes de declarar bug; confira os logs no Render.
- Env vars só nos painéis (Render/Netlify), declaradas em
  `render.yaml`/`netlify.toml`; segredo nunca no repo.
- Erro 502 com HTML cru na UI é bug do front (mensagem amigável via
  `api-error.ts`), não do usuário.
- Links de gerenciamento e limites do free tier: README,
  seção Deploy.

## Migration no merge: deploy verificado, sempre

- Deploy que falha **não avisa ninguém**: conferir no painel do
  Render (login pelo GitHub) o deploy de cada merge com migration
  até ficar **Live**, e ler as linhas do Flyway no log daquele
  deploy. Sem isso, o back fica horas na versão antiga com o front
  novo por cima — foi o incidente de 2026-12-24 (#680): 5 deploys
  falhados em ~5h e post salvando sem as fotos.
- Sequência de deploys falhando: a causa está no log do **primeiro**
  deploy que falhou; os seguintes só repetem o bloqueio.
- Flyway roda com `out-of-order=true` de propósito, e migration
  publicada nunca é editada nem renomeada — as regras completas
  estão em `docs/specs/database-migrations.md`.
