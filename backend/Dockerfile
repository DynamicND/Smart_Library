FROM maven:3.9.13-eclipse-temurin-21 AS build
WORKDIR /build
COPY pom.xml .
RUN mvn -B -ntp dependency:go-offline
COPY src/main/ src/main/
RUN mvn -B -ntp -DskipTests package

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --from=build /build/target/library-backend.jar app.jar
EXPOSE 8000
ENTRYPOINT ["java", "-jar", "app.jar"]
