package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.myportfy.account.domain.TokenPurpose;
import java.io.File;
import java.net.URL;
import java.nio.file.Files;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;

/**
 * A check de finalidade do token de confirmação (#1073): a V24 criou
 * {@code _confirmation_token_purpose_check} com as finalidades da
 * época e a V65 (#1057) não a atualizou com as da troca de e-mail —
 * em produção, gravar o token da troca violava a constraint e o
 * pedido respondia 500. O schema da suíte (create-drop, sem Flyway)
 * nunca teve a constraint, então a prova mora aqui, no padrão do
 * {@link PortfolioViewMigrationTest}: a lista vigente é lida dos
 * arquivos reais de migration e aplicada sobre o H2 em modo
 * PostgreSQL.
 */
class ConfirmationTokenPurposeMigrationTest {

    private static final Pattern CONSTRAINT_DEFINITION = Pattern.compile(
            "add constraint _confirmation_token_purpose_check\\s+check \\(purpose is null or purpose in\\s*\\(([^)]*)\\)\\)",
            Pattern.CASE_INSENSITIVE | Pattern.DOTALL);
    private static final Pattern QUOTED_VALUE = Pattern.compile("'([A-Z_]+)'");

    @Test
    void finalidadeDaTrocaEraRecusadaPelaConstraintDaV24() throws Exception {
        List<String> valoresDaV24 = valoresDaMigration("V24__confirmation_token_purpose.sql");

        try (Connection connection = openDatabase("v24");
                Statement statement = connection.createStatement()) {
            statement.execute("create table _confirmation_token (purpose varchar(32))");
            applyConstraint(statement, valoresDaV24);

            // O defeito de produção, reproduzido: as finalidades da
            // troca de e-mail não cabiam na constraint vigente.
            assertThatThrownBy(() -> insertPurpose(statement, "EMAIL_CHANGE_CONFIRMATION"))
                    .isInstanceOf(SQLException.class);
            assertThatThrownBy(() -> insertPurpose(statement, "EMAIL_CHANGE_RELEASE"))
                    .isInstanceOf(SQLException.class);
            insertPurpose(statement, "ACCOUNT_CONFIRMATION");
        }
    }

    @Test
    void constraintVigenteAceitaTodasAsFinalidadesDoEnum() throws Exception {
        List<String> vigentes = valoresVigentes();
        List<String> doEnum =
                Arrays.stream(TokenPurpose.values()).map(Enum::name).toList();

        assertThat(vigentes)
                .as("a check de finalidade precisa acompanhar o enum TokenPurpose (#1073)")
                .containsAll(doEnum);

        try (Connection connection = openDatabase("vigente");
                Statement statement = connection.createStatement()) {
            statement.execute("create table _confirmation_token (purpose varchar(32))");
            applyConstraint(statement, vigentes);

            for (String purpose : doEnum) {
                insertPurpose(statement, purpose);
            }
            // Tokens antigos sem finalidade seguem aceitos.
            statement.execute("insert into _confirmation_token (purpose) values (null)");
        }
    }

    /** A definição que vale é a da migration mais nova que recria a constraint. */
    private List<String> valoresVigentes() throws Exception {
        List<File> migrations = migrationFiles();
        migrations.sort(Comparator.comparingInt(ConfirmationTokenPurposeMigrationTest::versao));
        List<String> vigentes = null;
        for (File migration : migrations) {
            List<String> valores = extractValues(Files.readString(migration.toPath()));
            if (valores != null) {
                vigentes = valores;
            }
        }
        assertThat(vigentes)
                .as("nenhuma migration define _confirmation_token_purpose_check")
                .isNotNull();
        return vigentes;
    }

    private List<String> valoresDaMigration(String nomeDoArquivo) throws Exception {
        for (File migration : migrationFiles()) {
            if (migration.getName().equals(nomeDoArquivo)) {
                List<String> valores = extractValues(Files.readString(migration.toPath()));
                assertThat(valores)
                        .as("migration %s sem a constraint esperada", nomeDoArquivo)
                        .isNotNull();
                return valores;
            }
        }
        throw new IllegalStateException("migration não encontrada no classpath: " + nomeDoArquivo);
    }

    private List<File> migrationFiles() throws Exception {
        URL dir = getClass().getResource("/db/migration");
        assertThat(dir).isNotNull();
        File[] files = new File(dir.toURI()).listFiles((d, name) -> name.endsWith(".sql"));
        assertThat(files).isNotNull();
        return new ArrayList<>(Arrays.asList(files));
    }

    private static int versao(File migration) {
        Matcher matcher = Pattern.compile("^V(\\d+)__").matcher(migration.getName());
        return matcher.find() ? Integer.parseInt(matcher.group(1)) : 0;
    }

    /** Valores da lista {@code in (...)} da constraint, ou null se o script não a define. */
    private static List<String> extractValues(String script) {
        Matcher definition = CONSTRAINT_DEFINITION.matcher(script);
        if (!definition.find()) {
            return null;
        }
        List<String> values = new ArrayList<>();
        Matcher quoted = QUOTED_VALUE.matcher(definition.group(1));
        while (quoted.find()) {
            values.add(quoted.group(1));
        }
        return values;
    }

    private void applyConstraint(Statement statement, List<String> valores) throws Exception {
        String lista = valores.stream()
                .map(v -> "'" + v + "'")
                .reduce((a, b) -> a + ", " + b)
                .orElseThrow();
        statement.execute("alter table _confirmation_token add constraint _confirmation_token_purpose_check"
                + " check (purpose is null or purpose in ("
                + lista
                + "))");
    }

    private void insertPurpose(Statement statement, String purpose) throws Exception {
        statement.execute("insert into _confirmation_token (purpose) values ('" + purpose + "')");
    }

    private Connection openDatabase(String name) throws Exception {
        return DriverManager.getConnection("jdbc:h2:mem:" + name + ";MODE=PostgreSQL;DB_CLOSE_DELAY=-1", "sa", "");
    }
}
