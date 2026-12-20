package com.myportfy;

import org.junit.jupiter.api.Test;

import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Properties;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * O ambiente publicado no Render e dev (branch dev), nao producao.
 * O perfil dev nao pode voltar a ligar show-sql por padrao: SQL no log
 * custa CPU/IO no free tier. Debug local e opt-in via SHOW_SQL=true.
 */
class DevProfileConfigTest {

    @Test
    void perfilDevMantemShowSqlDesligadoPorPadrao() throws Exception {
        Properties dev = new Properties();
        try (InputStream in = getClass().getResourceAsStream("/application-dev.properties")) {
            assertThat(in).isNotNull();
            dev.load(in);
        }
        assertThat(dev.getProperty("spring.jpa.show-sql")).isEqualTo("${SHOW_SQL:false}");
        assertThat(dev.getProperty("spring.jpa.properties.hibernate.show_sql"))
                .isEqualTo("${SHOW_SQL:false}");
    }

    @Test
    void renderDeclaraPerfilDevComShowSqlDesligado() throws Exception {
        Path renderYaml = Path.of("..", "render.yaml");
        if (!Files.exists(renderYaml)) {
            renderYaml = Path.of("render.yaml");
        }
        String yaml = Files.readString(renderYaml);
        assertThat(yaml).contains("- key: APP_PROFILE\n        value: dev");
        assertThat(yaml).contains("- key: SHOW_SQL\n        value: \"false\"");
        assertThat(yaml).doesNotContain("value: prod");
    }
}
