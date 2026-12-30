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
 * upload derrubando a API por heap, o heap subiu de 192m para 272m e
 * o metaspace desceu de 192m para 160m. A divisão inicial (heap de
 * 320m e metaspace de 128m) foi corrigida antes do PR com a medição
 * do Grafana de 29/12/2026: metaspace usado em 141MiB, com pico de
 * 144MiB em 7 dias, então o teto de 128m repetiria o crash loop da
 * #243. A soma dos tetos fica em 496MB, dentro dos 512MB do plano
 * free.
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
        assertThat(heap).isEqualTo(272);
        assertThat(metaspace).isEqualTo(160);
        assertThat(codeCache).isEqualTo(32);
        assertThat(direct).isEqualTo(32);
        assertThat(metaspace)
                .as("metaspace acima do pico medido de 144MiB (Grafana, 29/12/2026)")
                .isGreaterThan(144);
        assertThat(heap + metaspace + codeCache + direct).isLessThanOrEqualTo(512);
    }
}
