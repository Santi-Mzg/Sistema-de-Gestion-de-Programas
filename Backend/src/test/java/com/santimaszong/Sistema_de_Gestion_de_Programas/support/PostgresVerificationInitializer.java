package com.santimaszong.Sistema_de_Gestion_de_Programas.support;

import org.postgresql.ds.PGSimpleDataSource;
import org.springframework.context.ApplicationContextInitializer;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.context.event.ContextRefreshedEvent;
import org.springframework.test.context.support.TestPropertySourceUtils;

import javax.sql.DataSource;
import java.util.UUID;

/** Opt-in de pruebas: solo PostgreSQL local y desechable, nunca la configuración institucional. */
public class PostgresVerificationInitializer implements ApplicationContextInitializer<ConfigurableApplicationContext> {
    public static final String PORT_PROPERTY = "silabus.test.postgres.port";

    @Override
    public void initialize(ConfigurableApplicationContext context) {
        String portValue = System.getProperty(PORT_PROPERTY);
        if (portValue == null) return;
        int port = Integer.parseInt(portValue);
        if (port < 1024 || port > 65535) throw new IllegalArgumentException("Puerto de PostgreSQL de pruebas inválido");

        String schema = "m1_" + UUID.randomUUID().toString().replace("-", "");
        String baseUrl = "jdbc:postgresql://127.0.0.1:" + port + "/silabus_m1";
        PGSimpleDataSource verification = new PGSimpleDataSource();
        verification.setURL(baseUrl);
        verification.setUser("silabus_m1");
        verification.setPassword("silabus_m1_test_only");
        verification.setConnectTimeout(5);
        try (var connection = verification.getConnection(); var statement = connection.createStatement()) {
            try (var marker = statement.executeQuery(
                    "select shobj_description(oid, 'pg_database') from pg_database where datname = current_database()")) {
                if (!marker.next() || !"silabus-m1-disposable".equals(marker.getString(1))) {
                    throw new IllegalStateException("La base no está marcada como desechable para M1");
                }
            }
            statement.execute("create schema " + schema);
        } catch (java.sql.SQLException ex) {
            throw new IllegalStateException("No se pudo preparar PostgreSQL desechable para M1", ex);
        }

        String url = baseUrl + "?currentSchema=" + schema;
        TestPropertySourceUtils.addInlinedPropertiesToEnvironment(context,
                "spring.datasource.url=" + url,
                "spring.datasource.username=silabus_m1",
                "spring.datasource.password=silabus_m1_test_only",
                "spring.datasource.driver-class-name=org.postgresql.Driver",
                "spring.datasource.hikari.maximum-pool-size=4",
                "spring.test.database.replace=none",
                "spring.jpa.hibernate.ddl-auto=create-drop",
                "spring.jpa.properties.hibernate.default_schema=" + schema,
                "spring.flyway.enabled=false",
                "spring.sql.init.mode=never");
        context.addApplicationListener(event -> {
            if (event instanceof ContextRefreshedEvent) {
                try (var connection = context.getBean(DataSource.class).getConnection()) {
                    if (!connection.getMetaData().getURL().equals(url)) {
                        throw new IllegalStateException("La verificación no está usando el PostgreSQL desechable esperado");
                    }
                } catch (java.sql.SQLException ex) {
                    throw new IllegalStateException("No se pudo verificar el destino de la base de pruebas", ex);
                }
            }
        });
    }
}
