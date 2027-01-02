package com.myportfy.shared.api.contract;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Set;
import org.junit.jupiter.api.Test;

/**
 * A mecânica da guarda de minimização (#927): o conjunto de chaves é
 * coletado com objetos aninhados e elementos de array unidos, e a
 * divergência nomeia as chaves que entraram e as que saíram — é essa
 * mensagem que o autor do campo novo lê no CI.
 */
class ResponseContractTest {

    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void conjuntosIguaisNaoDivergem() throws Exception {
        JsonNode body = mapper.readTree("{\"a\":1,\"items\":[{\"x\":1,\"y\":null}]}");
        Set<String> expected = Set.of("$", "$.a", "$.items", "$.items[]", "$.items[].x", "$.items[].y");

        assertThat(ResponseContract.divergence("exemplo", expected, ResponseContract.keyPaths(body)))
                .isNull();
    }

    @Test
    void campoNovoApareceComoAdicionadoNaMensagem() throws Exception {
        JsonNode body = mapper.readTree("{\"a\":1,\"createdAt\":\"2026-01-01T00:00:00\"}");

        String message = ResponseContract.divergence("exemplo", Set.of("$", "$.a"), ResponseContract.keyPaths(body));

        assertThat(message)
                .contains("exemplo")
                .contains("createdAt")
                .contains("front consumer")
                .contains("contracts/exemplo.keys");
    }

    @Test
    void campoRemovidoApareceComoAusenteNaMensagem() throws Exception {
        JsonNode body = mapper.readTree("{\"a\":1}");

        String message =
                ResponseContract.divergence("exemplo", Set.of("$", "$.a", "$.sumiu"), ResponseContract.keyPaths(body));

        assertThat(message).contains("$.sumiu");
    }

    @Test
    void arrayVazioRegistraSoOCaminhoDoElemento() throws Exception {
        JsonNode body = mapper.readTree("{\"items\":[]}");
        Set<String> expected = Set.of("$", "$.items", "$.items[]");

        assertThat(ResponseContract.divergence("exemplo", expected, ResponseContract.keyPaths(body)))
                .isNull();
    }

    @Test
    void elementosDeArrayComFormasDiferentesSeUnem() throws Exception {
        JsonNode body = mapper.readTree("{\"items\":[{\"a\":1},{\"b\":2}]}");
        Set<String> expected = Set.of("$", "$.items", "$.items[]", "$.items[].a", "$.items[].b");

        assertThat(ResponseContract.divergence("exemplo", expected, ResponseContract.keyPaths(body)))
                .isNull();
    }

    @Test
    void assertShapeSemArquivoDeContratoFalhaComInstrucao() {
        assertThatThrownBy(() -> ResponseContract.assertShape("contrato-inexistente", mapper.readTree("{}")))
                .isInstanceOf(AssertionError.class)
                .hasMessageContaining("contrato-inexistente");
    }
}
