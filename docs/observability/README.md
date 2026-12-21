# Observabilidade do backend — Grafana Cloud (etapas 1 e 2)

Métricas, traces e logs de request do Spring Boot no Grafana Cloud
por **push OTLP** direto da aplicação (Actuator + Micrometer
Tracing/OpenTelemetry), sem hospedar Grafana/Prometheus/Tempo/Loki
próprios e sem coletor no Render. Métricas internas de
Neon/Upstash/Render são a etapa 3.

```
Spring Boot --OTLP métricas 60s--> Grafana Cloud (Prometheus) -> Dashboard + Alertas
            --OTLP traces -------> Grafana Cloud (Tempo)
            --OTLP logs request --> Grafana Cloud (Loki)
Dashboard (pico de erro/latência) -> Tempo (trace) -> Loki (log pelo traceId)
Render Metrics (CPU/memória do container) -. conferência manual .-> dashboard
```

CPU/memória exatas do container continuam na página **Metrics** do
Render (streaming de infra para o Grafana exige workspace Pro). No
Grafana entram CPU do processo Java e heap, que respondem o
diagnóstico do dia a dia.

## Estado: código pronto, ativação manual pendente

O código e o dashboard estão versionados e a exportação fica
**desligada sem as variáveis de ambiente** — a aplicação sobe e
funciona igual (plug-and-play, como e-mail/imagem). Para ligar:

1. Criar conta/stack no **Grafana Cloud Free** (10 mil séries,
   retenção de 14 dias — suficiente para o estágio atual).
2. Na stack, abrir **Connections > OTLP** e copiar o endpoint de
   métricas (`https://otlp-gateway-<regiao>.grafana.net/otlp/v1/metrics`)
   e o **instance ID**.
3. Criar um **access policy token** com escrita de métricas, traces
   e logs (`metrics:write`, `traces:write`, `logs:write`).
4. No Render (serviço `myportfy-api` > Environment), preencher —
   já declaradas no `render.yaml` com `sync: false`, sem valores:
   - `GRAFANA_CLOUD_OTLP_ENDPOINT`
   - `GRAFANA_CLOUD_INSTANCE_ID`
   - `GRAFANA_CLOUD_API_TOKEN`
5. Redeploy (ou aguardar o auto-deploy) e gerar tráfego real
   (feed, login, post, comentário, portfólio): requests, sucesso/
   falha e latência aparecem em até ~2 min (push a cada 60s);
   traces de erro/lentos e logs de request em segundos (batch de
   5s). Os endpoints de traces/logs são derivados do de métricas
   (`/v1/traces`, `/v1/logs` no mesmo gateway); só preencher
   `GRAFANA_CLOUD_OTLP_TRACES_ENDPOINT` /
   `GRAFANA_CLOUD_OTLP_LOGS_ENDPOINT` se a stack usar hosts
   diferentes por sinal.
6. Importar o dashboard: Grafana > Dashboards > New > Import >
   enviar [`dashboard-my-portfy-backend.json`](dashboard-my-portfy-backend.json)
   e escolher o Prometheus da stack.
7. Alertas: definições em [`alerts.yaml`](alerts.yaml) (formato de
   provisionamento). Trocar `datasourceUid` pelo UID real do
   Prometheus da stack, importar/provisionar e ligar um canal de
   notificação. O alerta de ausência de métricas só faz sentido com
   o serviço acordado — o Render free dorme após ~15 min sem
   tráfego e para de exportar.
8. Após uma semana, conferir as séries ativas na stack e manter
   muito abaixo das 10 mil do free.

Para desligar, basta remover as três envs principais e redeployar:
métricas, traces e logs param juntos e o sampler de tracing desliga.
Token nunca vai para o repositório nem para log; a aplicação só loga
os endpoints quando a exportação liga.

## O que é exportado

Push OTLP a cada **60s**, timeout de conexão 2s e leitura 5s, numa
thread própria do registry — observabilidade nunca atrasa request
nem segura thread de atendimento. Actuator web mínimo:
`/actuator/health` (sem detalhes) e `/actuator/info`.
`/actuator/prometheus` **não** é exposto.

| Grupo | Métricas (nome Micrometer) | Labels |
|---|---|---|
| RED | `http.server.requests` (timer com buckets SLO 50ms–5s) | `uri` = template da rota, `method`, `status`, `outcome` |
| JVM/processo | `process.cpu.usage`, `jvm.memory.used/committed/max`, `jvm.gc.pause`, `jvm.threads.live`, `process.uptime` | `area`, `id` do pool/GC |
| Pool | `hikaricp.connections.active/idle/pending/max`, `hikaricp.connections.acquire` | `pool` |
| Cache | `myportfy.cache.requests`, `myportfy.cache.operation`, `myportfy.cache.enabled` | `result` (hit/miss/error), `operation` (get/put) |
| Provedores | `myportfy.provider.requests` | `provider` (brevo/resend/smtp/cloudinary/s3/none), `operation`, `outcome` |
| Negócio | `myportfy.business.events` | `event` (user_registered/post_created/comment_created/reaction_created) |
| Login | `myportfy.auth.logins` | `outcome` (success/failure/throttled) |

Toda métrica leva `application=my-portfy` e
`environment=<APP_PROFILE>`. No Grafana (Prometheus/Mimir) os nomes
viram `http_server_requests_seconds_bucket`, `jvm_memory_used_bytes`,
`myportfy_business_events_total` etc. — as queries do dashboard já
usam esse formato.

## Cardinalidade e privacidade

- Proibido label com `userId`, `postId`, `username`, e-mail, IP ou
  URL crua; rota sempre pelo template (`/posts/{id}`). Um
  `MeterFilter` nega qualquer métrica com label proibida e limita
  `http.server.requests` a 100 valores de `uri`.
- Nada de corpo de request/response, token, senha ou SQL em métrica.
- Buckets de histograma são só os SLO fixos (sem percentile
  histogram completo), para p50/p95/p99 sem multiplicar séries.

## Alertas

| Alerta | Condição | Janela |
|---|---|---|
| 5xx | taxa > 5% com volume > 0,1 req/s | 10 min |
| Latência | p95 > 2s | 15 min |
| Heap | usado > 85% do máximo | 15 min |
| Pool | threads esperando conexão > 0 | 5 min |
| Ausência | sem métricas (cuidado com o sleep do Render free) | 30 min |

## Traces e logs correlacionados (etapa 2)

### Amostragem (tail sampling em processo)

No início da request não se sabe se ela vai falhar ou demorar, então
a decisão é tomada no fim do trace, sem coletor externo:

- **Erro** (status ERROR, HTTP 5xx ou exceção): trace sempre
  exportado, inteiro, com spans filhos.
- **Lenta** (algum span com duração >= 1s, ajustável por
  `GRAFANA_TRACING_SLOW_THRESHOLD_MS`): sempre exportada.
- **Normal**: fração base de **10%** (ajustável por
  `GRAFANA_TRACING_SAMPLING_RATIO`, entre 0 e 1), decidida pelo
  traceId para o trace inteiro ficar ou cair junto. Nunca 100% de
  tudo no free tier.

Memória limitada por construção: no máximo 256 traces aguardando
decisão e 64 spans por trace (descarte do mais antigo ao estourar),
fila de exportação de 512 spans e batch assíncrono de 5s com gzip e
timeout de 5s — observabilidade não segura thread de request. Sem as
envs do Grafana o sampler é `alwaysOff`: nenhum span é gravado.

Spans: request HTTP (template da rota), `cache get/put` (operação e
hit/miss/error, nunca a chave) e `provider <operação>` de e-mail/
imagem (provedor, operação, desfecho). Não há span de SQL: capturar
query traria parâmetro junto e um span por query custaria mais do
que diagnostica neste estágio; tempo de banco aparece como o resto
da duração da request menos cache/provedor, com pool e latência de
aquisição nas métricas da etapa 1.

### Log estruturado de request

Uma linha **JSON (ECS)** por request no console, com timestamp,
nível, `traceId`/`spanId`, método, **template da rota** (nunca a URL
crua), status e `duration_ms`. Health checks ficam fora. Nível:
info no sucesso, warn em 4xx (sem stack trace de erro esperado) e
error em 5xx. Com o Grafana configurado, o mesmo evento é exportado
via OTLP para o **Loki** já com o traceId do span — é a ponte
trace -> log. Volume: 1 evento enxuto por request, muito abaixo dos
50 GB/mês do free; revisar a ingestão após uma semana de ativação.

Os **logs legados da aplicação não são exportados**: vários ainda
citam username/e-mail na mensagem e isso não pode ir para o Loki.
Eles seguem só no console do Render (agora em JSON, com traceId).
Exportar log de aplicação exige antes sanitizar essas mensagens.

Sem as envs, o log JSON local continua existindo (com traceId para
correlação no console), mas nada sai da aplicação.

### Como investigar um incidente

1. **Dashboard** (etapa 1): identifique o pico — 5xx, p95 ou pool —
   e a janela de tempo; anote a rota do painel RED.
2. **Tempo** (Explore > Tempo): busque traces da janela com
   `http.route = <template>` e status de erro, ou duração acima do
   limiar. Erro e lentidão são sempre amostrados, então o trace do
   pico existe. Abra o trace: spans de cache/provedor mostram onde o
   tempo foi; o que sobra é banco/serialização.
3. **Loki** (a partir do trace, ou Explore > Loki): filtre pelo
   `trace_id` do trace para ver o log da request (status, duração,
   rota). Para varrer sem trace: `{service_name="my-portfy"}` com
   `status >= 500` ou `duration_ms` alto.
4. **Render**: se não há trace nem log da janela, o problema é
   antes da aplicação — confira Metrics/Events do serviço (sleep do
   free, deploy, OOM) e o log do container.
5. **Neon/Upstash**: pool esperando conexão ou cache com erro no
   dashboard apontam para o banco/Redis; confira o painel do Neon
   (conexões, CPU) e do Upstash antes de mexer no código.

Meta: do alerta ao trace+log da request em menos de 2 minutos. Um
erro 500 proposital em ambiente de teste deve ser localizável só
pelo Grafana depois da ativação — essa validação real faz parte da
ativação (conta/envs), não deste código.


## Impacto medido

Medição local (perfil test/H2, exportação desligada — estado sem as
envs), 2 rodadas de 300 requests keep-alive após warmup, antes
(branch dev) e depois desta etapa:

| | `GET /posts` mediana | `GET /health` mediana | Heap usado após GC |
|---|---|---|---|
| Antes | 3,07 / 3,50 ms | 1,10 / 0,98 ms | ~56 MB |
| Depois | 3,67 / 3,55 ms | 1,35 / 1,42 ms | ~63 MB |

Diferença de latência dentro do ruído do ambiente local (p95 do
`/posts` ficou na mesma faixa, 40–47 ms, dominado por show-sql do
perfil test); heap sobe ~7 MB pelo Actuator/Micrometer residentes.
Com a exportação ligada, o custo adicional esperado é um push HTTP
a cada 60s fora do caminho das requests; re-medir após a ativação
comparando o painel de latência com o período anterior.

## Etapa 3 — banco, Redis e infraestrutura

Painel único com: Hikari (pool, espera, timeouts), Spring Data
(invocações/latência por repositório), Hibernate
(`hibernate_*`: queries, sessões, entidades, cache de segundo
nível — estatísticas ligadas em `application.properties`), Redis
(`myportfy_redis_*`: memória, clientes, comandos, chaves,
evictions via INFO consultado só na exportação; -1 sem Redis),
cache customizado (`myportfy_cache_*`) e disco do container
(`disk_*`). Cardinalidade fixa: nenhuma label por chave, query
ou usuário.
