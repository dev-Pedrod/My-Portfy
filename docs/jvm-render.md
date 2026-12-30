# JVM e threads no Render free

## Medição que justifica

- Render free: 512 MB e CPU muito limitada; gráfico de 18 a 20/12/2026 com memória média de 60% a 85% e picos perto de 90%, CPU com picos de 100%.
- Grafana (etapa #195): heap usado em torno de 200 MiB e cerca de 27 threads vivas em uso leve.
- Sem teto explícito, a JVM dimensiona heap pela memória do host e pode encostar no limite do container, com risco de OOM kill ou GC thrashing sob carga.
- Em 21/12/2026 o backend entrou em crash loop com `OutOfMemoryError: Metaspace` no teto de 128 MB (#243): Spring Boot + Hibernate + Micrometer/OTLP carregam classes demais para esse teto. O gargalo era fora do heap.
- Em 29/12/2026, medição do Grafana (#1106): metaspace usado em 141 MiB, pico de 144 MiB nos últimos 7 dias e committed de 142 MiB — acima do teto de 128 MB que causou o crash loop de 21/12. Qualquer divisão nova de memória precisa respeitar esse piso medido.

## Valores escolhidos

| Ajuste | Valor | Motivo |
| --- | --- | --- |
| Heap inicial/máximo | 128 MB / 272 MB | Sobe na #1106: o teto de 192 MB derrubava a API com OutOfMemoryError de heap na conversão de imagem do upload; 272 MB cobre o pior caso provado da conversão (base ~120 MB + 2 trabalhadores × até 64 MB = 248 MB) com folga |
| GC | SerialGC | Heap pequeno e CPU escassa: threads paralelas de GC disputam o pouco de CPU |
| Stack por thread | 512 KB | Metade do padrão; dezenas de threads paradas custam menos |
| Metaspace / code cache / direto | 160 MB / 32 MB / 32 MB | Metaspace desce dos 192 MB do #243 para 160 MB na #1106, acima do pico medido de 144 MiB em 7 dias (Grafana, 29/12/2026); 128 MB repetiria o crash loop de 21/12. Code cache e direto seguem onde estavam |
| OOM | ExitOnOutOfMemoryError | Falha rápida e restart limpo em vez de processo zumbi |
| Tomcat | máx. 50 threads, 5 spare, accept 50 | Padrão de 200 threads é desproporcional para 0,1 CPU |
| Executor assíncrono | core 2, máx. 4, fila 50 | Trabalho de fundo sem competir com requisições |

Soma dos tetos de memória: 272 + 160 + 32 + 32 = 496 MB, dentro dos 512 MB do plano free, com 16 MB de folga para stacks de thread e memória nativa (tetos são máximos por área, não reservas simultâneas).

Todos os valores de thread são calibráveis por env (`TOMCAT_THREADS_MAX`, `ASYNC_CORE_SIZE` etc.).

## Alertas

Heap acima de 85% já está em `docs/observability/alerts.yaml` (`myportfy-heap`). OOM/restart aparece como queda de uptime/cold start no monitoramento e no dashboard JVM.

## Revisão

Se o plano sair do free, revisar heap/GC/threads com a medição do Grafana antes de subir os tetos: heap maior sem CPU vira pausa de GC maior. Se o metaspace voltar a encostar no teto, o próximo passo é reduzir classes carregadas (dependências) ou subir de plano, não espremer mais o heap.

Em 29/12/2026 (#1106) o gargalo trocou de lado: quem estourou foi o heap, na conversão da foto do upload, que mantinha três rasters integrais vivos. A conversão foi reescrita para decodificar já reduzida (a correção de verdade) e, como folga, o heap subiu de 192 para 272 MB. A divisão inicial testada (heap 320 MB + metaspace 128 MB) foi corrigida antes do PR com a medição do Grafana do mesmo dia: metaspace usado em 141 MiB, com pico de 144 MiB em 7 dias, ou seja, o teto de 128 MB repetiria o crash loop de 21/12 (#243). A divisão final é heap 272 MB + metaspace 160 MB, somando 496 MB de tetos. Se o metaspace voltar a encostar no teto, vale a regra acima (reduzir classes ou subir de plano), não desfazer a folga do heap.
