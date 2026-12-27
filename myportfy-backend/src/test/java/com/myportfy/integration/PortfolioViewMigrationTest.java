package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

/**
 * A migration V59 (#879) sobre o schema mínimo que ela referencia:
 * cria portfolio_view e portfolio_view_monthly com o CHECK de
 * chave única (conta XOR hash do cookie) e o único do agregado
 * mensal. O script executado é o arquivo real da migration, lido
 * do classpath; o schema de teste da suíte (create-drop) não roda
 * Flyway, então a prova do DDL mora aqui, contra o H2 no modo
 * PostgreSQL (a validação final é o Postgres da stack E2E).
 *
 * <p>Os dois índices únicos parciais são a única parte que o H2
 * não executa (índice parcial não existe nele, nem no modo
 * PostgreSQL): o runner os separa e o teste confere que estão
 * definidos no script — no Postgres eles são a trava dura da
 * unicidade por visitante, que no comportamento é provada pelo
 * insert condicional da suíte de integração.</p>
 */
class PortfolioViewMigrationTest {

    @Test
    void criaTabelasComCheckEUnicoDoAgregado() throws Exception {
        try (Connection connection =
                DriverManager.getConnection("jdbc:h2:mem:v59;MODE=PostgreSQL;DB_CLOSE_DELAY=-1", "sa", "")) {
            Statement statement = connection.createStatement();
            statement.execute("create table _user (id bigint primary key)");
            statement.execute("create table _template (id bigint primary key)");
            statement.execute("insert into _user (id) values (1), (2)");
            statement.execute("insert into _template (id) values (10), (11)");

            List<String> partialIndexes = runMigrationScript(statement);
            assertThat(partialIndexes)
                    .anyMatch(sql -> sql.contains("uq_portfolio_view_template_viewer")
                            && sql.contains("where viewer_user_id is not null"))
                    .anyMatch(sql -> sql.contains("uq_portfolio_view_template_visitor")
                            && sql.contains("where visitor_key is not null"));

            // Linha válida de cada tipo de visitante.
            insertView(statement, 10, "2", "null");
            insertView(statement, 10, "null", "'" + "a".repeat(64) + "'");
            insertView(statement, 11, "2", "null");

            // As duas chaves juntas e nenhuma das duas: o CHECK barra.
            assertThatThrownBy(() -> insertView(statement, 10, "2", "'" + "b".repeat(64) + "'"))
                    .isInstanceOf(SQLException.class);
            assertThatThrownBy(() -> insertView(statement, 10, "null", "null")).isInstanceOf(SQLException.class);

            // Agregado mensal: um por (portfólio, mês).
            statement.execute("insert into portfolio_view_monthly (template_id, \"month\", unique_visitors)"
                    + " values (10, date '2026-09-01', 5)");
            assertThatThrownBy(() -> statement.execute(
                            "insert into portfolio_view_monthly (template_id, \"month\", unique_visitors)"
                                    + " values (10, date '2026-09-01', 3)"))
                    .isInstanceOf(SQLException.class);
            statement.execute("insert into portfolio_view_monthly (template_id, \"month\", unique_visitors)"
                    + " values (10, date '2026-10-01', 3)");

            assertThat(count(statement, "select count(*) from portfolio_view")).isEqualTo(3);
            assertThat(count(statement, "select count(*) from portfolio_view_monthly"))
                    .isEqualTo(2);
        }
    }

    private void insertView(Statement statement, long templateId, String viewer, String visitorKey) throws Exception {
        statement.execute("insert into portfolio_view"
                + " (owner_user_id, template_id, viewer_user_id, visitor_key, viewed_at) values (1, "
                + templateId + ", " + viewer + ", " + visitorKey + ", current_timestamp)");
    }

    private long count(Statement statement, String sql) throws Exception {
        try (var rows = statement.executeQuery(sql)) {
            rows.next();
            return rows.getLong(1);
        }
    }

    /** Executa o script real; devolve os índices parciais separados (o H2 não os suporta). */
    private List<String> runMigrationScript(Statement statement) throws Exception {
        String script;
        try (InputStream input = getClass().getResourceAsStream("/db/migration/V59__portfolio_views.sql")) {
            assertThat(input).isNotNull();
            script = new String(input.readAllBytes(), StandardCharsets.UTF_8);
        }
        List<String> partialIndexes = new ArrayList<>();
        for (String part : script.split(";")) {
            String sql = part.lines()
                    .filter(line -> !line.strip().startsWith("--"))
                    .reduce("", (a, b) -> a + "\n" + b)
                    .strip();
            if (sql.isEmpty()) continue;
            if (sql.startsWith("create unique index uq_portfolio_view")) {
                partialIndexes.add(sql.replaceAll("\\s+", " "));
                continue;
            }
            statement.execute(sql);
        }
        return partialIndexes;
    }
}
