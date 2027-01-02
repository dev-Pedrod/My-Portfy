---
name: run-tests
description: Rodar as suítes do My-Portfy (back, front, build).
---

# Rodar testes

```bash
cd myportfy-backend && ./mvnw test        # Java 21; H2, sem rede
cd myportfy-frontend && npm test          # Vitest
cd myportfy-frontend && npm run build     # typecheck + build
```

- Ambiente offline: use o Maven/JDK locais e o cache `~/.m2`
  (`mvn -o -Dmaven.repo.local=~/.m2/repository test`); não baixe
  dependência nova sem necessidade.
- Teste que falha só sob carga paralela: rode isolado para confirmar
  antes de declarar verde, e reporte isso.
- CI roda o mesmo em push/PR para `master` e `dev`; CI vermelho
  bloqueia o merge.
