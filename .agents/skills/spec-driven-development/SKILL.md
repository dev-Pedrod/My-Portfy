---
name: spec-driven-development
description: SDD completo do My-Portfy — constituição + spec/plan/tasks/validation por feature nova ou alterada, em docs/specs/<feature>/. Use ao iniciar ou documentar qualquer feature.
---

# Spec-Driven Development (SDD)

Toda feature nova ou alterada tem um pacote em `docs/specs/<feature>/`
com quatro arquivos, escritos a partir da constituição do projeto
(`docs/specs/constitution.md`):

1. `spec.md` — o quê e por quê: comportamento esperado, regras,
   critérios de aceite observáveis. Sem detalhe de implementação.
2. `plan.md` — como: desenho técnico, módulos/arquivos tocados,
   contratos (HTTP/JSON, schema), trade-offs e riscos.
3. `tasks.md` — passos executáveis em ordem, um item por vez
   (serial), marcando o que foi feito.
4. `validation.md` — evidência: testes rodados (comando e resultado),
   QA visual quando houver UI, e o que ficou pendente e por quê.

Regras:

- O pacote nasce com a feature; feature sem pacote não fecha.
- `validation.md` só registra o que foi realmente executado —
  nunca resultado presumido.
- Mudou o comportamento? Atualize `spec.md` no mesmo commit.
- Specs antigas em arquivo único (`docs/specs/<area>.md`) são
  migradas para o pacote quando a área for tocada.
