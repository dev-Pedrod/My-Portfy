# syntax=docker/dockerfile:1

FROM eclipse-temurin:21-jdk@sha256:a23dfdaf46f0fed2a5332565fe504fc02cfe0149ca68f6a58722ab96020cf68d AS build
WORKDIR /app
COPY .mvn/ .mvn/
COPY mvnw pom.xml ./
RUN sh mvnw -B -q dependency:go-offline
COPY src/ src/
RUN sh mvnw -B -q package -DskipTests

FROM eclipse-temurin:21-jre@sha256:29a28010cbba870b62ada5c495c258393aef8476c9ba886059de4901024bbd6b
WORKDIR /app
RUN groupadd --system app && useradd --system --gid app --home /app app
COPY --from=build /app/target/*.jar app.jar
USER app
EXPOSE 8080
# Render free: 512 MB / CPU muito limitada (docs/jvm-render.md).
# Orçamento da #1106 (revisão de 30/12/2026): heap 224m +
# metaspace 160m + code cache 32m + direto 16m = 432m de tetos,
# com ~80m de folga para stacks de thread e memória nativa.
# A divisão anterior (heap 272m; 496m de tetos ao todo no ar)
# morreu ao vivo em 30/12/2026 pela SOMA das áreas comprometidas:
# no Grafana, heap usado em ~100 MiB (comprometido 216 MiB),
# non-heap comprometido de 179 MiB e 46 a 48 threads vivas, sem
# OutOfMemoryError do Java e sem nenhum teto atingido; o Render
# matou o processo por passar dos 512 MB. O heap de 224m cobre o
# pior caso provado da conversão (perfil pica em ~10 MB; post
# decodifica para ~8 MP, ~32 MB + intermediários por trabalhador,
# 2 trabalhadores, sobre a base de ~120 MB). O metaspace medido
# no Grafana em 29/12/2026 era 141 MiB usados (pico de 144 MiB
# em 7 dias): teto de 128m repetiria o crash loop da #243.
# O direto de 16m (antes 32m) e o limite de 1 arena do Netty são
# apertos NOVOS desta revisão, justificados pelo uso direto
# medido em ~4 MiB (Grafana, 30/12/2026); nenhum dos dois rodava
# no ar antes. SerialGC evita threads de GC disputando CPU.
# Revisão final da #1106 (30/12/2026, experimento local com a
# aplicação real): o heap COMPROMETIDO ficava preso no teto com os
# padrões do SerialGC (comprometido em 224m com ~99 MB usados),
# porque a razão de espaço livre de 70% nunca disparava a
# devolução; -XX:MinHeapFreeRatio=15 e -XX:MaxHeapFreeRatio=40,
# com -Xms96m, fizeram o comprometido assentar em ~140 MB no
# experimento (RSS ~29 MB menor). E o assassino das mortes sob
# rajada era outro: o parse ANTLR frio e concorrente das JPQL
# grandes da busca retinha ~166 MB vivos e estourava o heap —
# corrigido no código (aquecimento sequencial na subida,
# SearchQueryWarmUp), não em flag.
# Revisão da #1169 (30/12/2026): a soma em rajada continuava
# encostando nos 512 MB (ver docs/jvm-render.md). As arenas do
# malloc do glibc são retenção nativa fora de todos os tetos: com
# ~55 threads alocando (decoders do ImageIO inclusos), cada arena
# guarda o que já liberou. MALLOC_ARENA_MAX=2 limita essa retenção
# sem tocar em nenhum teto da JVM.
ENV MALLOC_ARENA_MAX=2
ENV JAVA_TOOL_OPTIONS="-Xms96m -Xmx224m -XX:+UseSerialGC -Xss512k -XX:MaxMetaspaceSize=160m -XX:ReservedCodeCacheSize=32m -XX:MaxDirectMemorySize=16m -XX:+ExitOnOutOfMemoryError -Dio.netty.allocator.numDirectArenas=1 -Dio.netty.allocator.numHeapArenas=1 -XX:MinHeapFreeRatio=15 -XX:MaxHeapFreeRatio=40"
ENTRYPOINT ["java", "-jar", "app.jar"]
