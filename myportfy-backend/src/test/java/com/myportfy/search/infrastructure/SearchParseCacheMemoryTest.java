package com.myportfy.search.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.TimeUnit;
import org.hibernate.SessionFactory;
import org.junit.jupiter.api.Test;

/**
 * Regressão da #1106: as primeiras buscas de postagens e portfólios
 * de uma JVM fria, quando concorrentes, explodiam o cache de
 * predição do ANTLR do parse das JPQL grandes e a JVM morria com
 * OutOfMemoryError — no experimento local, ~166 MB de estruturas
 * vivas em ~15 s; ao vivo, a API caiu três vezes em 30/12/2026,
 * inclusive logo após um restart, sem upload nenhum. Este teste
 * roda a rajada real num processo filho com heap pequeno e a
 * SessionFactory fria: a sonda só sobrevive porque o aquecimento
 * de produção ({@link SearchQueryWarmUp}) parseia as duas JPQL em
 * sequência antes da rajada. Sem o aquecimento (ou com ele
 * esvaziado), o processo filho morre com OutOfMemoryError.
 */
class SearchParseCacheMemoryTest {

    /** Heap pequeno de propósito (sem o ExitOnOutOfMemoryError, para a sonda capturar o erro). */
    private static final List<String> CHILD_JVM_FLAGS =
            List.of("-Xms32m", "-Xmx160m", "-XX:+UseSerialGC", "-Xss512k", "-XX:MaxMetaspaceSize=128m");

    @Test
    void primeirasBuscasConcorrentesAposAquecimentoNaoEstouramHeapPequeno() throws Exception {
        Path output = Files.createTempFile("busca-fria-saida-", ".txt");
        try {
            List<String> command = new ArrayList<>();
            command.add(Path.of(System.getProperty("java.home"), "bin", "java").toString());
            command.addAll(CHILD_JVM_FLAGS);
            command.add("-cp");
            command.add(classpathDoProcessoFilho());
            command.add(SearchParseCacheMemoryProbe.class.getName());

            ProcessBuilder builder =
                    new ProcessBuilder(command).redirectErrorStream(true).redirectOutput(output.toFile());
            // As flags do filho são as do comando: nada de opções de JVM
            // herdadas do ambiente do teste.
            builder.environment().remove("JAVA_TOOL_OPTIONS");
            builder.environment().remove("_JAVA_OPTIONS");
            builder.environment().remove("JDK_JAVA_OPTIONS");
            Process process = builder.start();
            boolean finished = process.waitFor(300, TimeUnit.SECONDS);
            if (!finished) {
                process.destroyForcibly();
            }

            String result = Files.readString(output, StandardCharsets.UTF_8);
            assertThat(finished).as("processo filho terminou no prazo").isTrue();
            assertThat(process.exitValue())
                    .as("saída do processo filho: %s", result)
                    .isZero();
            assertThat(result).contains("BUSCA_OK");
        } finally {
            Files.deleteIfExists(output);
        }
    }

    /**
     * Classpath do processo filho: o deste processo (sob o Surefire
     * ele já traz classes e dependências) reforçado pelas âncoras —
     * o diretório ou jar de onde cada classe foi carregada aqui —
     * para o caso de o {@code java.class.path} apontar só para o jar
     * booter, que o filho não expande (mesma técnica do
     * ImageConversionMemoryTest).
     */
    private static String classpathDoProcessoFilho() throws Exception {
        Set<String> entries = new LinkedHashSet<>();
        for (String entry : System.getProperty("java.class.path").split(File.pathSeparator)) {
            if (!entry.isBlank()) {
                entries.add(entry);
            }
        }
        for (Class<?> anchor : List.of(
                SearchParseCacheMemoryProbe.class,
                SearchRepository.class,
                SearchQueryWarmUp.class,
                SessionFactory.class,
                jakarta.persistence.EntityManager.class,
                org.antlr.v4.runtime.Parser.class,
                org.h2.Driver.class,
                org.slf4j.LoggerFactory.class,
                org.jboss.logging.Logger.class,
                com.fasterxml.jackson.annotation.JsonFormat.class,
                net.bytebuddy.ByteBuddy.class)) {
            entries.add(Path.of(anchor.getProtectionDomain()
                            .getCodeSource()
                            .getLocation()
                            .toURI())
                    .toString());
        }
        return String.join(File.pathSeparator, entries);
    }
}
