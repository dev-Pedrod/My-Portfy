package com.myportfy.authentication.infrastructure;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

/**
 * Modo de teste do widget (#1231): a dupla condição é a trava do
 * desenho — propriedade ligada e siteverify fora da URL real.
 * Qualquer uma das duas sozinha mantém o widget real.
 */
class TurnstilePropertiesTest {

    private static final String LOCAL_SITEVERIFY = "http://turnstile-stub:8080/siteverify";

    @Test
    void ativoComPropriedadeLigadaESiteverifyLocal() {
        TurnstileProperties properties = new TurnstileProperties("secret-de-teste", LOCAL_SITEVERIFY, true);

        assertTrue(properties.isTestWidgetActive());
    }

    @Test
    void inativoComPropriedadeLigadaMasSiteverifyReal() {
        TurnstileProperties properties =
                new TurnstileProperties("secret-real", TurnstileProperties.REAL_SITEVERIFY_URL, true);

        assertFalse(properties.isTestWidgetActive());
    }

    @Test
    void inativoComPropriedadeDesligadaMesmoComSiteverifyLocal() {
        TurnstileProperties properties = new TurnstileProperties("secret-de-teste", LOCAL_SITEVERIFY, false);

        assertFalse(properties.isTestWidgetActive());
    }

    @Test
    void inativoNoPadraoDeProducao() {
        TurnstileProperties properties =
                new TurnstileProperties("secret-real", TurnstileProperties.REAL_SITEVERIFY_URL, false);

        assertFalse(properties.isTestWidgetActive());
    }
}
