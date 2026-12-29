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
# Heap 320m desde a #1106 (o teto de 192m derrubava a API com
# OutOfMemoryError de heap na conversão de imagem do upload);
# metaspace 128m + code cache 32m + direto 32m: 512m de tetos, o
# limite do plano. SerialGC evita threads de GC disputando CPU.
ENV JAVA_TOOL_OPTIONS="-Xms128m -Xmx320m -XX:+UseSerialGC -Xss512k -XX:MaxMetaspaceSize=128m -XX:ReservedCodeCacheSize=32m -XX:MaxDirectMemorySize=32m -XX:+ExitOnOutOfMemoryError"
ENTRYPOINT ["java", "-jar", "app.jar"]
