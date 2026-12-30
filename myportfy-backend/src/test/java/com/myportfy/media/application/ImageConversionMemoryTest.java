package com.myportfy.media.application;

import static org.assertj.core.api.Assertions.assertThat;

import java.awt.Color;
import java.awt.GradientPaint;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.TimeUnit;
import javax.imageio.ImageIO;
import org.apache.commons.io.FilenameUtils;
import org.imgscalr.Scalr;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.InputStreamSource;
import org.springframework.web.multipart.MultipartFile;

/**
 * Regressão da #1106: a conversão do upload de foto de perfil mantinha
 * três rasters integrais vivos e estourava o heap de produção (192 MB)
 * já com um PNG de ~12 MP — a API caía com OutOfMemoryError. Este
 * teste roda a conversão real num processo filho com as flags de JVM
 * do Dockerfile sobre um PNG com alfa de ~25 MP: sem a correção o
 * processo filho morre com OutOfMemoryError; com ela, converte o
 * avatar para o quadrado de 612×612 e o redutor de bytes devolve a
 * foto dentro do teto de 12 MP do que é guardado.
 */
class ImageConversionMemoryTest {

    /** Flags de memória do Dockerfile de produção (sem o ExitOnOutOfMemoryError, para a sonda capturar o erro). */
    private static final List<String> PRODUCTION_JVM_FLAGS = List.of(
            "-Xms128m",
            "-Xmx192m",
            "-XX:+UseSerialGC",
            "-Xss512k",
            "-XX:MaxMetaspaceSize=192m",
            "-XX:MaxDirectMemorySize=32m");

    @Test
    void pngDe25MpComAlfaConverteDentroDoHeapDeProducao() throws Exception {
        Path png = Files.createTempFile("avatar-25mp-", ".png");
        Path output = Files.createTempFile("avatar-25mp-saida-", ".txt");
        try {
            Files.write(png, pngComAlfa25Mp());

            List<String> command = new ArrayList<>();
            command.add(Path.of(System.getProperty("java.home"), "bin", "java").toString());
            command.addAll(PRODUCTION_JVM_FLAGS);
            command.add("-cp");
            command.add(classpathDoProcessoFilho());
            command.add(ImageConversionMemoryProbe.class.getName());
            command.add(png.toString());
            command.add(png.getFileName().toString());

            ProcessBuilder builder =
                    new ProcessBuilder(command).redirectErrorStream(true).redirectOutput(output.toFile());
            // As flags do filho são as do comando: nada de opções de JVM
            // herdadas do ambiente do teste.
            builder.environment().remove("JAVA_TOOL_OPTIONS");
            builder.environment().remove("_JAVA_OPTIONS");
            builder.environment().remove("JDK_JAVA_OPTIONS");
            Process process = builder.start();
            boolean finished = process.waitFor(180, TimeUnit.SECONDS);
            if (!finished) {
                process.destroyForcibly();
            }

            String result = Files.readString(output, StandardCharsets.UTF_8);
            assertThat(finished).as("processo filho terminou no prazo").isTrue();
            assertThat(process.exitValue())
                    .as("saída do processo filho: %s", result)
                    .isZero();
            assertThat(result).contains("CONVERSAO_OK 612x612");
            assertThat(result).contains("REDUZIDA_OK 2500x2500 px=6250000");
        } finally {
            Files.deleteIfExists(png);
            Files.deleteIfExists(output);
        }
    }

    /** PNG de 4999×4999 (~25 MP) com alfa; o gradiente suave mantém o arquivo pequeno. */
    private static byte[] pngComAlfa25Mp() throws Exception {
        BufferedImage image = new BufferedImage(4999, 4999, BufferedImage.TYPE_INT_ARGB);
        Graphics2D graphics = image.createGraphics();
        graphics.setPaint(
                new GradientPaint(0, 0, new Color(200, 40, 40, 217), 4999, 4999, new Color(40, 40, 200, 217)));
        graphics.fillRect(0, 0, 4999, 4999);
        graphics.dispose();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(image, "png", out);
        return out.toByteArray();
    }

    /**
     * Classpath do processo filho montado pelas âncoras: o diretório ou
     * jar de onde cada classe foi carregada neste processo (o
     * {@code java.class.path} sob o Surefire aponta só para o jar
     * booter, que o filho não expande).
     */
    private static String classpathDoProcessoFilho() throws Exception {
        Set<String> entries = new LinkedHashSet<>();
        for (Class<?> anchor : List.of(
                ImageConversionMemoryProbe.class,
                ImageConversion.class,
                MultipartFile.class,
                InputStreamSource.class,
                FilenameUtils.class,
                Scalr.class)) {
            entries.add(Path.of(anchor.getProtectionDomain()
                            .getCodeSource()
                            .getLocation()
                            .toURI())
                    .toString());
        }
        return String.join(File.pathSeparator, entries);
    }
}
