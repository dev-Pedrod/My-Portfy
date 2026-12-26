# Tasks — #458 — Fundação do login social

- [x] Spec/plan/tasks/validation da feature (SDD)
- [x] Migration V39 `external_identity`
- [x] Domínio: `ExternalProvider`, `ExternalIdentity`, repositório
- [x] Núcleo OAuth: propriedades, cookie assinado do fluxo pendente,
      porta do adaptador + registro, início e callback genéricos
      com rate limit
- [x] Resolução do callback: login, cadastro (username sugerido,
      e-mail verificado ou confirmação normal, foto importada),
      vínculo e conflito sem mescla
- [x] `UserService.createExternalUser` na API pública de `account`
- [x] Contas conectadas: listar e desvincular (guarda do último
      meio de entrada) + lista de provedores habilitados
- [x] Provedor falso (perfis test/e2e) com cenários da issue
- [x] Testes de integração/segurança do fluxo
- [x] Front: card Contas conectadas em Configurações + hooks +
      mensagem de conflito no login; testes Vitest
- [x] Jornada E2E com provedor falso (@smoke)
- [x] Code review + clean code do diff; suítes dos dois lados
