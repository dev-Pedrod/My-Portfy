# Spec — #363 — Varredura de conformidade do backend

Todos os módulos do backend seguem o mesmo padrão: api dividida em
`controller/`/`request/`/`response/`; nenhum arquivo `*Dto`, `*Util`,
`*Utils`, `*Helper` ou `*Manager`; nenhum arquivo de lógica acima de
250 linhas sem exceção declarada em `docs/architecture.md`; ArchUnit
verde. Refatoração pura: nenhum comportamento nem contrato HTTP/JSON
muda.
