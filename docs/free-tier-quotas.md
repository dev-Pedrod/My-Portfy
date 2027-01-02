# Cotas do free tier e proteção contra queima

Inventário de referência conferido em 2026-12-20. Planos gratuitos
mudam sem aviso: reconferir nos consoles antes de qualquer decisão
de custo. Nenhum plano pago por consumo deve ser ativado sem teto de
orçamento aprovado.

| Serviço | Uso no My-Portfy | Limite free de referência | O que acontece ao estourar |
|---|---|---|---|
| Render | API Docker (`myportfy-api`) | 750 horas de instância/mês por workspace; dorme após ~15 min sem tráfego; 512 MB RAM | Serviços free suspensos até o mês seguinte |
| Neon | PostgreSQL | 100 CU-horas/projeto/mês; 1 GB storage/projeto; scale-to-zero após ~5 min ocioso | Compute suspenso até o próximo período; escrita falha no teto de storage |
| Upstash Redis | Cache distribuído | 500 mil comandos/mês; 250 MB | Cache para de responder; a aplicação segue sem cache |
| Brevo | E-mail transacional | 300 e-mails/dia | Envios recusados até o dia seguinte |
| Grafana Cloud | Métricas OTLP | 10 mil séries ativas; retenção de 14 dias | Ingestão limitada/recusada |

## Proteções no código

- Feed público, categorias e portfólio público servidos de cache
  Redis; slug de portfólio inexistente tem cache negativo de 60s e
  slug fora do formato nem toca cache/banco.
- Chaves de cache são canônicas (username em minúsculas, páginas do
  feed por cursor/tamanho limitados), sem poluição por query livre.
- Polling de notificações: 60s, pausado com a aba oculta
  (`refetchIntervalInBackground: false`), contador cacheado por 45s
  e invalidado na escrita.
- E-mail: orçamento local por provedor (#861) — Brevo 300/dia
  (`EMAIL_BREVO_DAILY_LIMIT`), Resend 100/dia e 3.000/mês
  (`EMAIL_RESEND_DAILY_LIMIT`/`EMAIL_RESEND_MONTHLY_LIMIT`), SMTP
  sem teto. Em cada provedor, ao atingir 80% o digest de notificações
  é adiado e a reserva fica para confirmação de conta/reset de senha;
  em 100% a entrega desce ao próximo provedor da escada (failover só
  em recusa por cota/limite — ver `docs/specs/providers.md`). Os
  contadores são em memória (instância única); restart reinicia a
  contagem, por isso o teto configurado não deve passar da cota real.
- Rate limit em memória (Bucket4j + Caffeine) não gasta comandos do
  Upstash por requisição.

## Alertas de queima

Definições em `docs/observability/alerts.yaml`: taxa de requests
sustentada (proxy de tráfego de baixa taxa mantendo Render/Neon
acordados), uso do orçamento de e-mail via métrica de provedor e
operações de cache. A projeção fina de CU-horas/comandos continua
nos consoles de Neon/Upstash (etapa 3 da observabilidade); conferir
semanalmente enquanto o tráfego for baixo.
