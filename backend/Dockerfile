# Stage 1 : compilation du JAR Spring Boot avec Maven + JDK 21
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app

# Mise en cache des dépendances Maven avant de copier les sources
COPY pom.xml .
RUN mvn dependency:go-offline -B

COPY src ./src
RUN mvn package -DskipTests -B

# Stage 2 : image d'exécution légère (JRE 21 Alpine)
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app

RUN addgroup -S studhub && adduser -S studhub -G studhub \
    && mkdir -p /app/uploads \
    && chown -R studhub:studhub /app

COPY --from=build --chown=studhub:studhub /app/target/*.jar app.jar

USER studhub

EXPOSE 8080

ENTRYPOINT ["java", "-jar", "/app/app.jar"]
