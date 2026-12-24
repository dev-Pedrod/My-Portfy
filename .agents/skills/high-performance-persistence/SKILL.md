---
name: high-performance-persistence
description: Regras obrigatórias de performance de persistência (JPA/Hibernate/Postgres) do My-Portfy, baseadas em High Performance Java Persistence (Vlad Mihalcea). Leia antes de criar ou alterar qualquer query, repository, entidade ou endpoint de leitura.
---

# High Performance Persistence (obrigatório)

Objetivo: máxima performance e mínima memória de servidor/banco.
Cada query extra multiplica com o número de usuários. Na dúvida,
meça: conte statements por requisição antes e depois.

## Regras

1. **Leitura é projeção DTO, não entidade.** Endpoint que só
   exibe dado seleciona só as colunas da tela, direto num
   record/DTO (JPQL constructor expression ou SQL nativo).
   Entidade é para escrita (dirty checking/lock).
2. **Associação nasce `LAZY`. Fetch é por query.** Nunca
   `FetchType.EAGER` global. Quem lê declara: projeção com
   join, `JOIN FETCH` (to-one e no máximo uma coleção) ou
   `@EntityGraph`.
3. **N+1 é bug.** Proibido acessar associação lazy dentro de
   loop/stream. Resolva na query: projeção > fetch join >
   batch (`@BatchSize`). Cache não corrige N+1, só esconde.
4. **Paginação sem `COUNT` e sem OFFSET profundo.** Feed/lista
   infinita usa keyset/cursor `(created_at, id)` ou `Slice`
   com `size + 1`. `Page` só quando o total é exibido de
   verdade. Fetch de coleção nunca junto com paginação
   (Hibernate pagina em memória): pagine IDs, busque depois.
5. **Transação de leitura é `readOnly`.** Serviço de leitura
   com `@Transactional(readOnly = true)`; escrita com
   transação curta, sem chamada externa (HTTP/e-mail) dentro.
6. **OSIV desligado.** `spring.jpa.open-in-view=false`. Tudo
   que a tela precisa é buscado no serviço, dentro da
   transação. `LazyInitializationException` indica fetch
   faltando na query, não motivo para religar OSIV.
7. **Índice segue a query quente.** `WHERE` + `ORDER BY` da
   query viram índice composto na mesma ordem, via migration
   Flyway idempotente. Valide com `EXPLAIN ANALYZE` em volume
   realista (dezenas de milhares de linhas), nunca no banco
   vazio.
8. **Contador não se busca em loop.** Contagem exibida em
   lista vem agregada na mesma projeção (`COUNT`/`GROUP BY`/
   window) ou de coluna desnormalizada mantida na escrita.
9. **Usuário da sessão não se relê.** Principal do JWT já traz
   id/username; leitura não recarrega a entidade do usuário.
   Dado pessoal (ex.: minha reação) entra na projeção com
   `LEFT JOIN` filtrado, sem query extra por item.
10. **Cache é a última camada.** Primeiro a query certa,
    depois cache (Redis) do que é igual para todo mundo.
    Invalidação sem `KEYS` (bloqueante): `SCAN` ou chave
    versionada. Nunca cachear dado pessoal em chave pública.
11. **Pool enxuto e explícito.** Hikari dimensionado para o
    banco real (free tier = pool pequeno, timeout curto).
    Conexão presa é memória e fila no Postgres.
12. **Orçamento de queries por endpoint.** Metas: feed ≤2,
    comentários ≤2, quem reagiu 1, notificações 1, portfólio
    público ≤2 sem cache, editor ≤2. Feature nova de leitura
    declara quantas queries faz e prova com teste/log
    (Hibernate Statistics). Estourou a meta, justifique no PR
    ou corrija antes do merge.
13. **Migration replica a entidade inteira, inclusive a base.**
    Tabela de entidade que estende `DomainEntity` nasce com
    `id`, `created_at`, `updated_at` e `disabled_at` (tipos
    como na V1: `timestamp(6)`), além dos campos próprios.
    O Hibernate roda `ddl-auto=validate` no Postgres real
    (stack E2E e produção): coluna faltando derruba a subida
    da aplicação. **A suíte de integração não prova a
    migration**: os testes usam H2 com `create-drop`, que gera
    o schema a partir da entidade e esconde qualquer
    divergência do DDL. Quem valida a migration é a stack E2E
    (ou uma subida com `validate` contra Postgres). Migration
    nova = conferir o DDL campo a campo contra o mapeamento
    completo da entidade antes do commit.
14. **Minimização de dados: a busca nasce enxuta e o DTO nasce
    do consumo.** DTO de resposta só tem campo que o frontend
    lê de verdade (componente, hook ou spec E2E). Campo sem
    consumidor não entra no DTO, não entra na projeção e não
    é selecionado no banco — remover no mapeamento sem remover
    da query não cumpre a regra. Proibido selecionar coluna
    que não chega a nenhum campo do DTO. Proibido carregar
    entidade inteira para usar 1–3 campos: leitura parcial é
    projeção com só as colunas consumidas. Proibido carregar
    entidade para testar existência: existência é `existsBy...`
    ou `select 1`. Vale para toda busca — endpoint, job
    agendado, e-mail, provedor externo e comunicação interna
    entre módulos (evento e projeção interna também só
    carregam o que o consumidor usa). Campo novo em DTO nasce
    junto com o consumidor no frontend; campo que perdeu o
    consumidor sai do DTO, da projeção e da query no mesmo PR.

## Checklist antes de commit (leitura nova/alterada)

- [ ] Projeção DTO com só as colunas exibidas?
- [ ] Nenhum lazy acessado em loop; fetch declarado na query?
- [ ] Sem `COUNT` desnecessário; paginação keyset/`Slice`?
- [ ] `readOnly` na leitura; transação de escrita curta?
- [ ] Índice cobre `WHERE` + `ORDER BY` (EXPLAIN conferido)?
- [ ] Statements por requisição contados e dentro da meta?
- [ ] Migration confere campo a campo com a entidade, inclusive as colunas da classe base?

Referências públicas: vladmihalcea.com — Hibernate performance
tuning tips, Open Session in View anti-pattern, DTO projection,
SQL Seek/Keyset Pagination.
