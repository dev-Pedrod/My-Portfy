package com.myportfy.shared.richtext;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class RichTextSanitizerTest {

    @Test
    void plainLegacyTextPassesThroughUntouched() {
        assertEquals("texto <b>puro</b>", RichTextSanitizer.sanitize("texto <b>puro</b>"));
        assertEquals(5, RichTextSanitizer.plainLength("texto"));
    }

    @Test
    void richTextKeepsWhitelistedFormatting() {
        String stored = RichTextSanitizer.sanitize(
                "rich:v1:<p>Olá <strong>mundo</strong> <em>todos</em></p><ul><li>um</li></ul>");
        assertEquals(
                "rich:v1:<p>Olá <strong>mundo</strong> <em>todos</em></p><ul><li>um</li></ul>",
                stored);
    }

    @Test
    void stripsScriptsHandlersAndDangerousLinks() {
        String stored = RichTextSanitizer.sanitize(
                "rich:v1:<p onclick=\"alert(1)\">oi</p><script>alert(2)</script>"
                        + "<a href=\"javascript:alert(3)\">clique</a>"
                        + "<img src=x onerror=\"alert(4)\">"
                        + "<a href=\"https://example.com\">seguro</a>");
        assertFalse(stored.contains("script"));
        assertFalse(stored.contains("onclick"));
        assertFalse(stored.contains("onerror"));
        assertFalse(stored.contains("javascript:"));
        assertTrue(stored.contains("href=\"https://example.com\""));
        assertTrue(stored.contains("rel=\"noopener noreferrer nofollow\""));
    }

    @Test
    void plainLengthIgnoresMarkup() {
        assertEquals(9, RichTextSanitizer.plainLength(
                "rich:v1:<p><strong>negrito</strong>!</p>"));
    }
}
