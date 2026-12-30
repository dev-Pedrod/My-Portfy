# JVM e threads no Render free

## Medição que justifica

- Render free: 512 MB e CPU muito limitada; gráfico de 18 a 20/12/2026 com memória média de 60% a 85% e picos perto de 90%, CPU com picos de 100%.
- Grafana (etapa #195): heap usado em torno de 200 MiB e cerca de 27 threads vivas em uso leve.
- Sem teto explícito, a JVM dimensiona heap pela memória do host e pode encostar no limite do container, com risco de OOM kill ou GC thrashing sob carga.
- Em 21/12/2026 o backend entrou em crash loop com `OutOfMemoryError: Metaspace` no teto de 128 MB (#243): Spring Boot + Hibernate + Micrometer/OTLP carregam classes demais para esse teto. O gargalo era fora do heap.
- Em 29/12/2026, medição do Grafana (#1106): metaspace usado em 141 MiB, pico de 144 MiB nos últimos 7 dias e committed de 142 MiB — acima do teto de 128 MB que causou o crash loop de 21/12. Qualquer divisão nova de memória precisa respeitar esse piso medido.
- Em 30/12/2026, com a correção da conversão já no ar (#1106), o teste ao vivo do upload do PNG de 25 MP passou (foto salva), mas a instância morreu cerca de 25 s depois da última requisição, sem `OutOfMemoryError` do Java e sem nenhum teto atingido: no Grafana, heap usado em ~100 MiB (comprometido 216 MiB), non-heap comprometido de 179 MiB, code cache ~21 MiB, direto ~4 MiB e 46 a 48 threads vivas (pico 50). Foi morte pela soma das áreas comprometidas: os tetos somavam 496 MB dos 512 MB e os ~16 MB restantes não cobrem stacks de thread e memória nativa. O restart no plano free levou ~4 min até voltar a servir. Lição: o que mata é a soma do comprometido, não o teto isolado; a folga fora dos tetos precisa ser orçada de verdade.

## Valores escolhidos

| Ajuste | Valor | Motivo |
| --- | --- | --- |
| Heap inicial/máximo | 128 MB / 224 MB | Sobe de 192 MB na #1106 (o teto antigo derrubava a API com OutOfMemoryError de heap na conversão) e desce de 272 MB na revisão de 30/12/2026: 224 MB cobre o pior caso provado da conversão nova (perfil pica em ~10 MB; post decodifica para ~8 MP, ~32 MB + intermediários por trabalhador, 2 trabalhadores, sobre a base de ~120 MB) e devolve folga real ao processo |
| GC | SerialGC | Heap pequeno e CPU escassa: threads paralelas de GC disputam o pouco de CPU |
| Stack por thread | 512 KB | Metade do padrão; dezenas de threads paradas custam menos |
| Metaspace / code cache / direto | 160 MB / 32 MB / 16 MB | Metaspace desce dos 192 MB do #243 para 160 MB na #1106, acima do pico medido de 144 MiB em 7 dias (Grafana, 29/12/2026); 128 MB repetiria o crash loop de 21/12. Code cache segue onde estava; direto apertado de 32 MB para 16 MB e arenas do Netty limitadas a 1, aperto novo da revisão de 30/12/2026 justificado pelo uso direto medido de ~4 MiB (Grafana, 30/12/2026) |
| OOM | ExitOnOutOfMemoryError | Falha rápida e restart limpo em vez de processo zumbi |
| Tomcat | máx. 20 threads, 5 spare, accept 50 | Revisão de 30/12/2026 (#1106): com 0,1 CPU, 50 threads de requisição não têm quem as alimente e cada uma custa stack; o pico medido foi de 50 threads vivas no processo inteiro |
| Executor assíncrono | core 2, máx. 4, fila 50 | Trabalho de fundo sem competir com requisições |

Soma dos tetos de memória: 224 + 160 + 32 + 16 = 432 MB, dentro dos 512 MB do plano free, com ~80 MB de folga para stacks de thread e memória nativa. A folga é parte do orçamento, não sobra: em 30/12/2026 a soma anterior (496 MB de tetos no ar) deixou ~16 MB para stacks e nativo e o processo morreu pela soma das áreas comprometidas, sem estourar nenhum teto.

Todos os valores de thread são calibráveis por env (`TOMCAT_THREADS_MAX`, `ASYNC_CORE_SIZE` etc.).

## Alertas

Heap acima de 85% já está em `docs/observability/alerts.yaml` (`myportfy-heap`). OOM/restart aparece como queda de uptime/cold start no monitoramento e no dashboard JVM.

## Revisão

Se o plano sair do free, revisar heap/GC/threads com a medição do Grafana antes de subir os tetos: heap maior sem CPU vira pausa de GC maior. Se o metaspace voltar a encostar no teto, o próximo passo é reduzir classes carregadas (dependências) ou subir de plano, não espremer mais o heap.

Em 29/12/2026 (#1106) o gargalo trocou de lado: quem estourou foi o heap, na conversão da foto do upload, que mantinha três rasters integrais vivos. A conversão foi reescrita para decodificar já reduzida (a correção de verdade) e, como folga, o heap subiu de 192 para 272 MB. A divisão inicial testada (heap 320 MB + metaspace 128 MB) foi corrigida antes do PR com a medição do Grafana do mesmo dia: metaspace usado em 141 MiB, com pico de 144 MiB em 7 dias, ou seja, o teto de 128 MB repetiria o crash loop de 21/12 (#243). A divisão final é heap 272 MB + metaspace 160 MB, somando 496 MB de tetos. Se o metaspace voltar a encostar no teto, vale a regra acima (reduzir classes ou subir de plano), não desfazer a folga do heap.

Em 30/12/2026 a divisão 272/160 foi a produção e falhou no teste ao vivo de fechamento da #1106: o upload do PNG de 25 MP como foto de perfil passou (a conversão nova aguentou), a busca seguinte respondeu, e ~25 s depois da última requisição a instância morreu por memória de novo. Grafana e logs do Render mostraram morte pela soma: heap usado ~100 MiB (comprometido 216 MiB), non-heap comprometido 179 MiB, 46 a 48 threads vivas, nenhum `OutOfMemoryError` do Java e nenhum teto atingido; o Render registrou apenas "usou mais de 512 MB". Com 496 MB de tetos no ar, os ~16 MB fora dos tetos não pagam stacks (~48 threads × 512 KB) mais a memória nativa. A divisão nova é heap 224 MB + metaspace 160 MB + code cache 32 MB + direto 16 MB = 432 MB de tetos e ~80 MB de folga orçada, com o Tomcat em no máximo 20 threads de requisição. O heap de 224 MB cobre o pior caso provado da conversão nova com margem (ver tabela). A validação é repetir ao vivo, depois do deploy, o mesmo upload de 25 MP seguido de rajada de buscas, observando o Grafana.
