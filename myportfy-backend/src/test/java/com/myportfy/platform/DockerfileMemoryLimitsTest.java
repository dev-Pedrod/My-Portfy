package com.myportfy.platform;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;

/**
 * Regressão da #243 (auditoria #734): o back entrou em crash loop no
 * Render free por OutOfMemoryError de Metaspace com o teto de 128m.
 * Os tetos de memória moram no Dockerfile; este teste é a guarda para
 * uma troca acidental dos flags não voltar a estourar os 512MB do
 * plano. Rebalanceamento da #1106: com a conversão de imagem do
 * upload derrubando a API por heap, o heap subiu de 192m para 320m e
 * o metaspace desceu de 192m para 128m — a soma dos tetos fica em
 * 512MB, o limite do plano free.
 */
class DockerfileMemoryLimitsTest {

    private static int flagMb(String content, String flag) {
        Matcher matcher = Pattern.compile(Pattern.quote(flag) + "=?(\\d+)m").matcher(content);
        assertThat(matcher.find()).as("flag %s presente no Dockerfile", flag).isTrue();
        return Integer.parseInt(matcher.group(1));
    }

    @Test
    void tetosDeMemoriaDoDockerfileCabemNoPlanoFree() throws IOException {
        String dockerfile = Files.readString(Path.of("Dockerfile"));
        int heap = flagMb(dockerfile, "-Xmx");
        int metaspace = flagMb(dockerfile, "-XX:MaxMetaspaceSize");
        int codeCache = flagMb(dockerfile, "-XX:ReservedCodeCacheSize");
        int direct = flagMb(dockerfile, "-XX:MaxDirectMemorySize");
        assertThat(heap).isEqualTo(320);
        assertThat(metaspace).isEqualTo(128);
        assertThat(codeCache).isEqualTo(32);
        assertThat(direct).isEqualTo(32);
        assertThat(heap + metaspace + codeCache + direct).isLessThanOrEqualTo(512);
    }
}
