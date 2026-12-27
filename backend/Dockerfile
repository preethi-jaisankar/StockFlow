FROM eclipse-temurin:21-jre
WORKDIR /app
RUN useradd --system --uid 10001 stockflow
COPY --chown=stockflow:stockflow docker-build/app.jar app.jar
USER stockflow
EXPOSE 8081
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75.0", "-jar", "/app/app.jar"]
