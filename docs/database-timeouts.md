# Timeouts de conexão, pool e query

Proteção contra conexões lentas segurando threads do Tomcat e
conexões do Hikari. Valores padrão no código, ajustáveis por env:

| Camada | Padrão | Env |
|---|---|---|
| Tomcat connection-timeout | 10s | `TOMCAT_CONNECTION_TIMEOUT` |
| Tomcat header máximo | 16KB | `TOMCAT_MAX_HEADER_SIZE` |
| Tomcat max-swallow / form post | 5MB (limite de upload) | `TOMCAT_MAX_SWALLOW_SIZE`, `TOMCAT_MAX_FORM_POST_SIZE` |
| Hikari pool máximo / mínimo (fixo) | 10 / 10 | `DB_POOL_MAX_SIZE`, `DB_POOL_MIN_IDLE` |
| Hikari espera por conexão | 3s, depois 503 + `Retry-After: 5` | `DB_POOL_CONNECTION_TIMEOUT` |
| Hikari validação / idle / lifetime | 1s / 10min / 30min | `DB_POOL_VALIDATION_TIMEOUT`, `DB_POOL_IDLE_TIMEOUT`, `DB_POOL_MAX_LIFETIME` |
| Leak detection | 20s só no perfil dev | `DB_POOL_LEAK_DETECTION` |
| Postgres `statement_timeout` | 30s por papel (migration V28) | — |
| Postgres `idle_in_transaction_session_timeout` | 30s por papel (migration V28) | — |
| Provedores HTTP (Brevo/Resend) | conectar 3s, ler 10s | — |
| Cloudinary / S3 | conectar 3s, chamada 30s | — |
| Redis (cache) | comando 300ms | — |

## Pool quente (#835)

O pool é fixo: `minimum-idle` igual ao `maximum-pool-size` (10), as
conexões nascem abertas e nunca encolhem. Antes (#835), com
`minimum-idle=1`, `idle-timeout=60s` e `max-lifetime=5min`, o pool
encolhia e reciclava o tempo todo, e cada conexão nova pagava o
handshake TCP+TLS+autenticação entre o Render (EUA) e o Neon (SP) —
0,5–1,5s antes da primeira query, em qualquer rota. Os lifetimes
formam a cadeia keepalive (30s) < idle-timeout (10min) <
max-lifetime (30min), com o teto abaixo do `server_lifetime` do
pooler do Neon (1h). A espera por conexão segue em 3s: com o pool
quente, esperar é só contenção entre threads, nunca handshake.

## Neon: pooler na aplicação, direto só onde precisa

- A `DATABASE_URL` da aplicação deve usar o endpoint **pooler** do
  Neon (host com `-pooler`), que multiplexa conexões e protege o
  compute free. O pool local pequeno (10) complementa, não substitui.
- Flyway roda na mesma URL e funciona pelo pooler para as migrations
  atuais. Se uma migration futura precisar de recurso de sessão
  (advisory lock longo, `LISTEN`, DDL transacional especial), rodar
  essa migration pontualmente pela conexão direta e documentar aqui.
- `SET` de sessão não é confiável em transaction pooling: por isso
  os timeouts do Postgres são por papel (`ALTER ROLE ... SET`),
  aplicados na migration V28. Se o papel não tiver privilégio, a
  migration só avisa; aplicar manualmente no console do Neon:

```sql
ALTER ROLE <usuario_da_aplicacao> SET statement_timeout = '30s';
ALTER ROLE <usuario_da_aplicacao> SET idle_in_transaction_session_timeout = '30s';
```

Conferir com `SHOW statement_timeout;` numa conexão nova.

