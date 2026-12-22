## O que muda

<!-- Resumo curto; link da issue/spec quando houver. -->

## Architecture standards (quatro perguntas)

- [ ] Reutilizou o que já existia (classe/método/record/componente/query)?
- [ ] Arquivo dentro do teto (250 linhas back / 300 front) ou exceção justificada?
- [ ] Padrão declarado com a variação real (sem pattern por estética)?
- [ ] Fronteira de módulo respeitada (API pública, ID, projeção ou evento)?

## Code review pós-feature (obrigatório)

- [ ] Diff revisado pela skill `.agents/skills/code-review/SKILL.md`
- [ ] Arquitetura plug-and-play respeitada (sem `if` de provedor)
- [ ] Segurança/auth e validação conferidas; nenhum segredo no diff
- [ ] Identidade visual e pt-BR mantidos; sem feature fake
- [ ] Spec em `docs/specs/` atualizada (se o comportamento mudou)
- [ ] Back: `./mvnw test` verde · Front: `npm test` + `npm run build` verdes
- [ ] Commits conventional em inglês, sem co-author/atribuição de IA
