package com.myportfy.media.infrastructure;

import org.junit.jupiter.api.Test;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.client.RestClient;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;

/**
 * Timeout dos provedores mora no RestClient injetado: e-mail
 * 3s/10s, upload 3s/30s. Provider nao sobrescreve a
 * requestFactory do builder (isso apagava o mock dos testes e
 * chamava a API real).
 */
class ProviderRestClientConfigTest {

    private final ProviderRestClientConfig config =
            new ProviderRestClientConfig();

    @Test
    void emailClientHasShortTimeouts() {
        assertTimeouts(config.emailRestClient(RestClient.builder()),
                3000, 10000);
    }

    @Test
    void uploadClientHasLongerReadTimeout() {
        assertTimeouts(config.uploadRestClient(RestClient.builder()),
                3000, 30000);
    }

    private void assertTimeouts(RestClient client, int connect, int read) {
        Object factory = ReflectionTestUtils.getField(client, "clientRequestFactory");
        SimpleClientHttpRequestFactory simple =
                assertInstanceOf(SimpleClientHttpRequestFactory.class, factory);
        assertEquals(connect,
                ReflectionTestUtils.getField(simple, "connectTimeout"));
        assertEquals(read,
                ReflectionTestUtils.getField(simple, "readTimeout"));
    }
}
