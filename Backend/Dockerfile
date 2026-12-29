FROM maven:3.9.9-eclipse-temurin-21 AS build

WORKDIR /app

COPY . .

# Permitir construir también desde una copia de trabajo de Windows.
RUN sed -i 's/\r$//' ./mvnw && chmod +x ./mvnw

RUN ./mvnw clean package -DskipTests

FROM eclipse-temurin:21-jre
WORKDIR /app

# La comprobación de salud necesita curl, provisto por la imagen base.
RUN command -v curl >/dev/null \
    && addgroup --system spring \
    && adduser --system spring --ingroup spring

COPY --from=build --chown=spring:spring /app/target/*.jar app.jar

ENV PORT=8080
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD curl --fail --silent --show-error --max-time 4 "http://127.0.0.1:${PORT}/actuator/health" || exit 1

USER spring:spring

# exec permite que Java reciba directamente las señales de parada del contenedor.
CMD ["sh", "-c", "exec java -jar app.jar --server.port=\"$PORT\""]
