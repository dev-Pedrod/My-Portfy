package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

/**
 * A migration V58 (#855) sobre tabelas no formato anterior a ela:
 * os cinco nomes do enum viram o emoji canonizado de cada um nas
 * DUAS tabelas de reacao, e o CHECK que limitava a coluna aos
 * nomes sai — reagir com um emoji fora dos cinco passa a caber.
 * O script executado e o arquivo real da migration, lido do
 * classpath; o schema de teste da suite (create-drop) nao roda
 * Flyway, entao a conversao se prova aqui, contra o H2 no modo
 * PostgreSQL (a validacao final e o Postgres da stack E2E).
 */
class ReactionEmojiMigrationTest {

    @Test
    void converteOsCincoNomesNasDuasTabelasERemoveOsChecks() throws Exception {
        try (Connection connection =
                DriverManager.getConnection("jdbc:h2:mem:v58;MODE=PostgreSQL;DB_CLOSE_DELAY=-1", "sa", "")) {
            Statement statement = connection.createStatement();
            createPreV58Tables(statement);
            insertLegacyRows(statement);

            runMigrationScript(statement);

            assertThat(typesOf(statement, "post_reactions"))
                    .containsExactlyInAnyOrder(
                            "\u2764\uFE0F", "\u26A1", "\uD83D\uDC4F", "\uD83D\uDCA1", "\uD83D\uDE02");
            assertThat(typesOf(statement, "comment_reactions"))
                    .containsExactlyInAnyOrder(
                            "\u2764\uFE0F", "\u26A1", "\uD83D\uDC4F", "\uD83D\uDCA1", "\uD83D\uDE02");

            // Sem o CHECK, um emoji fora dos cinco entra direto.
            statement.execute("insert into post_reactions (type) values ('\uD83D\uDD25')");
            statement.execute("insert into comment_reactions (type) values ('\uD83D\uDD25')");
            assertThat(typesOf(statement, "post_reactions")).contains("\uD83D\uDD25");
            assertThat(typesOf(statement, "comment_reactions")).contains("\uD83D\uDD25");
        }
    }

    private void createPreV58Tables(Statement statement) throws Exception {
        statement.execute("create table post_reactions (type varchar(32) not null,"
                + " constraint post_reactions_type_check"
                + " check (type in ('LIGHTNING', 'LIKE', 'CLAP', 'IDEA', 'FUNNY')))");
        statement.execute("create table comment_reactions (type varchar(32) not null,"
                + " constraint comment_reactions_type_check"
                + " check (type in ('LIGHTNING', 'LIKE', 'CLAP', 'IDEA', 'FUNNY')))");
    }

    private void insertLegacyRows(Statement statement) throws Exception {
        for (String name : List.of("LIKE", "LIGHTNING", "CLAP", "IDEA", "FUNNY")) {
            statement.execute("insert into post_reactions (type) values ('" + name + "')");
            statement.execute("insert into comment_reactions (type) values ('" + name + "')");
        }
    }

    private void runMigrationScript(Statement statement) throws Exception {
        String script;
        try (InputStream input = getClass().getResourceAsStream("/db/migration/V58__reaction_emoji.sql")) {
            assertThat(input).isNotNull();
            script = new String(input.readAllBytes(), StandardCharsets.UTF_8);
        }
        for (String part : script.split(";")) {
            String sql = part.lines()
                    .filter(line -> !line.strip().startsWith("--"))
                    .reduce("", (a, b) -> a + "\n" + b)
                    .strip();
            if (!sql.isEmpty()) statement.execute(sql);
        }
    }

    private List<String> typesOf(Statement statement, String table) throws Exception {
        List<String> types = new ArrayList<>();
        try (ResultSet rows = statement.executeQuery("select type from " + table)) {
            while (rows.next()) types.add(rows.getString(1));
        }
        return types;
    }
}
