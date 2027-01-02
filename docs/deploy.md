# Deploy e releases

## Ambientes

| Ambiente | Branch | Front | Back |
| --- | --- | --- | --- |
| Dev | `dev` | Netlify (`dev-myportfy`) | Render free (`myportfy-api`) |
| Preview | qualquer outra | Netlify draft deploy | dev, ou serviço preview no Render |
| Release | `master` | — | — (tag + GitHub Release) |

O push na `dev` faz auto-deploy do front (Netlify) e do back (Render).
O Render atual e ambiente **dev**, nao producao: `APP_PROFILE=dev`
(declarado no `render.yaml` e no painel) e `SHOW_SQL=false`, para o
SQL nao poluir o log nem custar CPU/IO no free tier. O perfil `prod`
fica reservado para um futuro ambiente de producao. Para debug local
com SQL no log, rode o back com `SHOW_SQL=true`.
Mergear `dev` → `master` não faz deploy: gera a tag de versão e a
release (ver abaixo).

A origem no Render pode ser fechada para acesso direto com o
segredo de borda do signed proxy da Netlify (`EDGE_PROXY_SECRET`
nos dois lados, nesta ordem: Netlify assina primeiro, Render exige
depois). Código pronto e desligado por padrão; ativação, verificação
e rollback em `docs/edge-proxy.md`.

## Preview com `#deploy` (testar sem mergear na dev)

Inclua `#deploy` na mensagem de um commit em qualquer branch que não
seja `master`/`dev`:

```bash
git commit -m "feat(feed): try new card layout #deploy"
git push
```

O workflow `.github/workflows/preview-deploy.yml` roda e publica o
link no resumo da execução (aba Actions). Também dá para disparar na
mão em Actions → "Preview deploy (#deploy)" → Run workflow, escolhendo
a branch.

### O que é deployado

- **Front**: draft deploy no Netlify com alias por commit,
  `https://preview-<sha7>--dev-myportfy.netlify.app`. Não substitui o
  site da `dev`. Como o `netlify.toml` proxia `/api` para o Render da
  `dev`, o preview do front conversa com o back de dev — ótimo para
  testar UI, insuficiente para testar mudança de API.
- **Back (opcional)**: se existir um serviço preview separado no
  Render, o workflow dispara o deploy hook dele fixando o commit
  (`?ref=<sha>`). Render free não tem preview por PR (isso é plano
  pago); o caminho free é um segundo serviço free apontando para a
  branch de teste, com banco/envs próprios.

### Configuração única (secrets do repositório)

Em Settings → Secrets and variables → Actions:

| Nome | Tipo | Onde pegar |
| --- | --- | --- |
| `NETLIFY_AUTH_TOKEN` | secret | Netlify → User settings → Applications → Personal access token |
| `NETLIFY_SITE_ID` | secret | Netlify → site `dev-myportfy` → Site configuration → Site ID |
| `NETLIFY_SITE_NAME` | variable | `dev-myportfy` (só para montar o link no resumo) |
| `RENDER_PREVIEW_DEPLOY_HOOK` | secret | Render → serviço preview → Settings → Deploy Hook (opcional) |

Sem os secrets o workflow não falha: ele registra no resumo o que
falta configurar. Nenhum secret novo é versionado no repositório.

Limites honestos do free: o serviço preview do Render dorme como o de
dev (primeiro acesso lento) e precisa das próprias env vars
(`JWT_SECRET`, `DATABASE_URL` etc.) — use um banco Neon separado ou
uma branch do Neon para não testar migration em cima dos dados de dev.

## Tag de versão ao mergear na master

O workflow `.github/workflows/release.yml` roda em todo push na
`master`:

1. Se o commit já tem tag `vX.Y.Z`, não faz nada (sem duplicar).
2. Sem nenhuma tag, a primeira release é **`v0.1.0`** — ainda não é
   1.0, o projeto está em refinamento.
3. Depois, o bump vem dos conventional commits desde a última tag:
   `feat:` sobe minor; `BREAKING CHANGE` ou `tipo!:` sobe major
   (minor enquanto estiver abaixo de 1.0.0); o resto sobe patch.
4. Cria tag anotada no commit da `master` e publica GitHub Release
   com notas geradas a partir dos PRs/commits.

Permissão mínima: o workflow só pede `contents: write` (tag +
release). Para lançar a 1.0 quando chegar a hora, crie a tag `v1.0.0`
manualmente no commit da master; as próximas releases seguem a regra
acima a partir dela.
