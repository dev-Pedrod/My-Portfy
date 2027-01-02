package com.myportfy.email.infrastructure;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import java.util.List;
import org.junit.jupiter.api.Test;

/**
 * Regressão da #1118: os logs são exportados ao Grafana Cloud, então
 * a máscara do caminho de envio nunca pode devolver o endereço
 * completo — só o começo da parte local e o domínio.
 */
class EmailAddressMaskTest {

    @Test
    void keepsLocalPrefixAndDomain() {
        assertEquals("ma***@gmail.com", EmailAddressMask.mask("maria.silva@gmail.com"));
        assertEquals("jo***@dominio.com.br", EmailAddressMask.mask("joao+tag@dominio.com.br"));
    }

    @Test
    void shortLocalPartKeepsSingleCharacter() {
        assertEquals("a***@example.com", EmailAddressMask.mask("ab@example.com"));
        assertEquals("a***@example.com", EmailAddressMask.mask("a@example.com"));
    }

    @Test
    void neverEchoesRawValueForMissingOrMalformedInput() {
        assertEquals("***", EmailAddressMask.mask(null));
        assertEquals("***", EmailAddressMask.mask(""));
        assertEquals("***", EmailAddressMask.mask("sem-arroba"));
        assertEquals("***", EmailAddressMask.mask("@gmail.com"));
    }

    @Test
    void maskedOutputNeverContainsTheFullAddress() {
        List<String> addresses = List.of(
                "maria.silva@gmail.com",
                "joao+tag@dominio.com.br",
                "ab@example.com",
                "a@example.com",
                "usuario.nome+newsletter@empresa.com.br");
        for (String address : addresses) {
            String masked = EmailAddressMask.mask(address);
            assertFalse(masked.contains(address), masked);
            String local = address.substring(0, address.indexOf('@'));
            if (local.length() > 2) {
                assertFalse(masked.contains(local), masked);
            }
        }
    }
}
