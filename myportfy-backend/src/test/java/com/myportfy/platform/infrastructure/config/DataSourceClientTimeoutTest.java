package com.myportfy.platform.infrastructure.config;

import static org.assertj.core.api.Assertions.assertThat;

import com.zaxxer.hikari.HikariDataSource;
import java.util.Properties;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

/**
 * #1002: os timeouts do cliente JDBC precisam estar ligados nas
 * propriedades do datasource (connectTimeout=5s e socketTimeout=20s
 * do pgjdbc, via data-source-properties do Hikari). Sem eles, uma
 * consulta travada na rede segura a conexão do pool até o
 * statement_timeout de 30s do servidor — no incidente de
 * 2026-12-28 a busca reteve conexões por 30s+, o health check
 * entrou em timeout e a instância reiniciou.
 */
@SpringBootTest
@ActiveProfiles("test")
class DataSourceClientTimeoutTest {

    @Autowired
    private DataSource dataSource;

    @Test
    void clienteJdbcTemTimeoutDeConexaoESocket() {
        assertThat(dataSource).isInstanceOf(HikariDataSource.class);
        Properties properties = ((HikariDataSource) dataSource).getDataSourceProperties();

        assertThat(String.valueOf(properties.get("connectTimeout"))).isEqualTo("5");
        assertThat(String.valueOf(properties.get("socketTimeout"))).isEqualTo("20");
    }
}
