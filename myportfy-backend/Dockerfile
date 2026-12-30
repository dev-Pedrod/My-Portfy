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
# Heap 272m desde a #1106 (o teto de 192m derrubava a API com
# OutOfMemoryError de heap na conversão de imagem do upload);
# metaspace 160m + code cache 32m + direto 32m: 496m de tetos,
# com folga para stacks de thread e memória nativa. O metaspace
# medido no Grafana em 29/12/2026 era 141 MiB usados (pico de
# 144 MiB em 7 dias): teto de 128m repetiria o crash loop da
# #243. SerialGC evita threads de GC disputando CPU.
ENV JAVA_TOOL_OPTIONS="-Xms128m -Xmx272m -XX:+UseSerialGC -Xss512k -XX:MaxMetaspaceSize=160m -XX:ReservedCodeCacheSize=32m -XX:MaxDirectMemorySize=32m -XX:+ExitOnOutOfMemoryError"
ENTRYPOINT ["java", "-jar", "app.jar"]
