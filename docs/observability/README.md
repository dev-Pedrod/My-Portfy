# Observabilidade do backend — Grafana Cloud (etapa 1)

Métricas do Spring Boot no Grafana Cloud por **push OTLP** direto da
aplicação (Actuator + Micrometer), sem hospedar Grafana/Prometheus/
Loki próprios e sem coletor no Render. Logs/traces correlacionados
são a etapa 2; métricas internas de Neon/Upstash/Render, a etapa 3.

```
Spring Boot (Actuator + Micrometer) --OTLP push 60s--> Grafana Cloud (Prometheus gerenciado)
                                                          |-> Dashboard My-Portfy — Backend
                                                          |-> Alertas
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
3. Criar um **access policy token** com escrita de métricas
   (`metrics:write`).
4. No Render (serviço `myportfy-api` > Environment), preencher —
   já declaradas no `render.yaml` com `sync: false`, sem valores:
   - `GRAFANA_CLOUD_OTLP_ENDPOINT`
   - `GRAFANA_CLOUD_INSTANCE_ID`
   - `GRAFANA_CLOUD_API_TOKEN`
5. Redeploy (ou aguardar o auto-deploy) e gerar tráfego real
   (feed, login, post, comentário, portfólio): requests, sucesso/
   falha e latência aparecem em até ~2 min (push a cada 60s).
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

Para desligar, basta remover as três envs e redeployar. Token nunca
vai para o repositório nem para log; a aplicação só loga o endpoint
quando a exportação liga.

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
