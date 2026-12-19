---
name: deploy
description: Deploy e diagnóstico do My-Portfy (Netlify + Render + Neon).
---

# Deploy

- Push na `dev` dispara auto-deploy: Netlify (front + proxy `/api`)
  e Render (back Docker). Banco: Neon Postgres.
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
