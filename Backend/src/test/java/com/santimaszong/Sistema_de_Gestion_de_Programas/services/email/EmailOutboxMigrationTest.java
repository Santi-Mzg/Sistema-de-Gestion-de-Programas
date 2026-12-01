package com.santimaszong.Sistema_de_Gestion_de_Programas.services.email;

import com.santimaszong.Sistema_de_Gestion_de_Programas.domain.entities.EmailOutboxEntity;
import com.santimaszong.Sistema_de_Gestion_de_Programas.support.IsolatedApplicationTest;
import org.hibernate.cfg.Configuration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.datasource.AbstractDataSource;
import org.springframework.jdbc.datasource.init.ScriptUtils;
import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.SQLException;
import java.util.UUID;
import static org.assertj.core.api.Assertions.*;

class EmailOutboxMigrationTest extends IsolatedApplicationTest {
    @Autowired DataSource dataSource;

    @Test void sqlCreaTablaCompatibleConHibernateEnEsquemaDescartable() throws Exception {
        String schema = "outbox_" + UUID.randomUUID().toString().replace("-", "");
        try (Connection connection = dataSource.getConnection()) {
            String previous = connection.getSchema();
            try {
                try (var statement = connection.createStatement()) { statement.execute("CREATE SCHEMA \"" + schema + "\""); }
                connection.setSchema(schema);
                var resource = new ClassPathResource("db/migration/V2__create_email_outbox.sql");
                ScriptUtils.executeSqlScript(connection, resource);
                ScriptUtils.executeSqlScript(connection, resource);
                Configuration configuration = new Configuration().addAnnotatedClass(EmailOutboxEntity.class);
                configuration.setProperty("hibernate.hbm2ddl.auto", "validate");
                configuration.setProperty("hibernate.default_schema", "\"" + connection.getSchema() + "\"");
                configuration.getProperties().put("hibernate.connection.datasource", new AbstractDataSource() {
                    @Override public Connection getConnection() throws SQLException {
                        Connection result = dataSource.getConnection();
                        result.setSchema(schema);
                        return result;
                    }
                    @Override public Connection getConnection(String username, String password) throws SQLException {
                        return getConnection();
                    }
                });
                try (var factory = configuration.buildSessionFactory()) { assertThat(factory.isOpen()).isTrue(); }
                try (var statement = connection.createStatement();
                     var result = statement.executeQuery("SELECT COUNT(*) FROM email_outbox")) {
                    assertThat(result.next()).isTrue(); assertThat(result.getInt(1)).isZero();
                }
            } finally {
                connection.setSchema(previous);
                try (var statement = connection.createStatement()) { statement.execute("DROP SCHEMA \"" + schema + "\" CASCADE"); }
            }
        }
    }
}
