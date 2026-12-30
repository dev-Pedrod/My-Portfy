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
 * #243.
 *
 * <p>Revisão de 30/12/2026 (#1106): com a divisão 272m/160m no ar, o
 * teste ao vivo do upload de 25 MP passou, mas a instância morreu
 * ~25s depois da última requisição, pela SOMA das áreas
 * comprometidas: heap usado em ~100MiB (comprometido 216MiB),
 * non-heap comprometido de 179MiB, 46 a 48 threads vivas, sem
 * OutOfMemoryError do Java e sem nenhum teto atingido; os tetos
 * somavam 496MB e sobravam ~16MB para stacks e memória nativa. O
 * heap desceu para 224m (cobre o pior caso provado da conversão) e
 * a soma dos tetos fica em 432MB: a guarda agora também exige folga
 * de pelo menos 64MB para stacks de thread e memória nativa.
 *
 * <p>Revisão final de 30/12/2026 (#1106): o experimento local com a
 * aplicação real mediu o heap comprometido preso no teto (224MB
 * comprometidos com ~99MB usados) porque o MaxHeapFreeRatio padrão
 * de 70% nunca dispara a devolução no SerialGC. Com
 * MinHeapFreeRatio=15 e MaxHeapFreeRatio=40 e o heap inicial em
 * 96MB, o comprometido assentou em ~140MB (RSS ~29MB menor). A
 * guarda passa a exigir as duas flags de devolução e o Xms de 96m.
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
        assertThat(heap).isEqualTo(224);
        assertThat(metaspace).isEqualTo(160);
        assertThat(codeCache).isEqualTo(32);
        assertThat(direct).isEqualTo(16);
        assertThat(metaspace)
                .as("metaspace acima do pico medido de 144MiB (Grafana, 29/12/2026)")
                .isGreaterThan(144);
        int sum = heap + metaspace + codeCache + direct;
        assertThat(sum).isEqualTo(432);
        assertThat(sum).isLessThanOrEqualTo(512);
        assertThat(512 - sum)
                .as("folga para stacks de thread e memória nativa (morte pela soma, 30/12/2026)")
                .isGreaterThanOrEqualTo(64);
    }

    @Test
    void heapDevolveMemoriaParadaComFreeRatio() throws IOException {
        String dockerfile = Files.readString(Path.of("Dockerfile"));
        assertThat(flagMb(dockerfile, "-Xms"))
                .as("heap inicial baixo: quem devolve memória não precisa nascer no teto")
                .isEqualTo(96);
        assertThat(dockerfile)
                .as("sem MaxHeapFreeRatio baixo o SerialGC nunca encolhe o comprometido (#1106)")
                .contains("-XX:MinHeapFreeRatio=15")
                .contains("-XX:MaxHeapFreeRatio=40");
    }
}
