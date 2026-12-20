package com.myportfy.media.infrastructure;

import org.springframework.http.client.SimpleClientHttpRequestFactory;

import java.time.Duration;

/**
 * Timeouts curtos das chamadas HTTP a provedores externos: provedor
 * mudo falha no prazo em vez de segurar a thread (e, no cadastro, a
 * resposta) indefinidamente.
 */
public final class HttpTimeouts {

    private HttpTimeouts() {
    }

    public static SimpleClientHttpRequestFactory factory(
            Duration connect, Duration read) {
        SimpleClientHttpRequestFactory factory =
                new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(connect);
        factory.setReadTimeout(read);
        return factory;
    }
}
