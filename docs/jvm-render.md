# JVM e threads no Render free

## Medição que justifica

- Render free: 512 MB e CPU muito limitada; gráfico de 18 a 20/12/2026 com memória média de 60% a 85% e picos perto de 90%, CPU com picos de 100%.
- Grafana (etapa #195): heap usado em torno de 200 MiB e cerca de 27 threads vivas em uso leve.
- Sem teto explícito, a JVM dimensiona heap pela memória do host e pode encostar no limite do container, com risco de OOM kill ou GC thrashing sob carga.
- Em 21/12/2026 o backend entrou em crash loop com `OutOfMemoryError: Metaspace` no teto de 128 MB (#243): Spring Boot + Hibernate + Micrometer/OTLP carregam classes demais para esse teto. O gargalo era fora do heap.

## Valores escolhidos

| Ajuste | Valor | Motivo |
| --- | --- | --- |
| Heap inicial/máximo | 128 MB / 320 MB | Sobe na #1106: o teto de 192 MB derrubava a API com OutOfMemoryError de heap na conversão de imagem do upload |
| GC | SerialGC | Heap pequeno e CPU escassa: threads paralelas de GC disputam o pouco de CPU |
| Stack por thread | 512 KB | Metade do padrão; dezenas de threads paradas custam menos |
| Metaspace / code cache / direto | 128 MB / 32 MB / 32 MB | Metaspace cede 64 MB ao heap na #1106 (era 192 MB desde o OOM de 21/12); code cache e direto seguem onde estavam |
| OOM | ExitOnOutOfMemoryError | Falha rápida e restart limpo em vez de processo zumbi |
| Tomcat | máx. 50 threads, 5 spare, accept 50 | Padrão de 200 threads é desproporcional para 0,1 CPU |
| Executor assíncrono | core 2, máx. 4, fila 50 | Trabalho de fundo sem competir com requisições |

Soma dos tetos de memória: 320 + 128 + 32 + 32 = 512 MB, o limite do plano free (tetos são máximos por área, não reservas simultâneas).

Todos os valores de thread são calibráveis por env (`TOMCAT_THREADS_MAX`, `ASYNC_CORE_SIZE` etc.).

## Alertas

Heap acima de 85% já está em `docs/observability/alerts.yaml` (`myportfy-heap`). OOM/restart aparece como queda de uptime/cold start no monitoramento e no dashboard JVM.

## Revisão

Se o plano sair do free, revisar heap/GC/threads com a medição do Grafana antes de subir os tetos: heap maior sem CPU vira pausa de GC maior. Se o metaspace voltar a encostar no teto, o próximo passo é reduzir classes carregadas (dependências) ou subir de plano, não espremer mais o heap.

Em 29/12/2026 (#1106) o gargalo trocou de lado: quem estourou foi o heap, na conversão da foto do upload, que mantinha três rasters integrais vivos. A conversão foi reescrita para decodificar já reduzida (a correção de verdade) e, como folga, o heap subiu de 192 para 320 MB com o metaspace descendo de 192 para 128 MB. O crash loop de 21/12 era metaspace a 128 MB: se ele voltar, vale a regra acima (reduzir classes ou subir de plano), não desfazer a folga do heap.
