# syntax=docker/dockerfile:1

FROM eclipse-temurin:21-jdk AS build
WORKDIR /app
COPY .mvn/ .mvn/
COPY mvnw pom.xml ./
RUN sh mvnw -B -q dependency:go-offline
COPY src/ src/
RUN sh mvnw -B -q package -DskipTests

FROM eclipse-temurin:21-jre
WORKDIR /app
RUN groupadd --system app && useradd --system --gid app --home /app app
COPY --from=build /app/target/*.jar app.jar
USER app
EXPOSE 8080
# Render free: 512 MB / CPU muito limitada (docs/jvm-render.md).
# Metaspace 128m estourou (crash loop OOM em 21/12/2026): heap 192m +
# metaspace 192m + code cache 32m + direto 32m = 448m de tetos, margem
# para stacks e SO. SerialGC evita threads de GC disputando CPU.
ENV JAVA_TOOL_OPTIONS="-Xms128m -Xmx192m -XX:+UseSerialGC -Xss512k -XX:MaxMetaspaceSize=192m -XX:ReservedCodeCacheSize=32m -XX:MaxDirectMemorySize=32m -XX:+ExitOnOutOfMemoryError"
ENTRYPOINT ["java", "-jar", "app.jar"]
