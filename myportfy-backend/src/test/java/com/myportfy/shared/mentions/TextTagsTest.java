package com.myportfy.shared.mentions;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class TextTagsTest {

    @Test
    void extraiHashtagsEMencoesIgnorandoEmail() {
        String text = "Oi @dev-pedrod, veja #Tecnologia e #Carreira. "
                + "Contato: joao@example.com";
        assertEquals(java.util.Set.of("Tecnologia", "Carreira"),
                TextTags.hashtags(text));
        assertEquals(java.util.Set.of("dev-pedrod"), TextTags.mentions(text));
    }

    @Test
    void tetoDeMencoesECorpoGrandeSemTravar() {
        StringBuilder b=new StringBuilder();
        for(int i=0;i<500;i++) b.append("@user").append(i).append(' ');
        b.append("#".repeat(100000));
        assertEquals(10, TextTags.mentions(b.toString()).size());
    }
    @Test
    void normalizaCategoriaSemAcentoECaixa() {
        assertEquals(TextTags.normalize("Tecnologia"),
                TextTags.normalize("tecnologia"));
        assertTrue(TextTags.hashtags(null).isEmpty());
        assertTrue(TextTags.mentions("").isEmpty());
    }
}
