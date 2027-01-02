package com.myportfy.shared.api.contract;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Set;
import java.util.TreeSet;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Guarda de minimização (#927): afirma que o conjunto EXATO de chaves
 * de uma resposta JSON — raiz e objetos aninhados — é o do contrato
 * versionado em {@code src/test/resources/contracts/<nome>.keys} (um
 * caminho por linha, ordenado; arrays viram {@code []} no caminho e os
 * elementos se unem num conjunto só).
 *
 * <p>Campo novo sem deliberação quebra o {@code mvn verify}: para
 * mudar a forma de propósito, o mesmo PR identifica o consumidor no
 * front e atualiza o arquivo de contrato (regra no AGENTS.md do
 * repo). Campo que some da resposta também quebra — contrato e API
 * andam juntos nos dois sentidos.
 */
public final class ResponseContract {

    private static final ObjectMapper MAPPER = new ObjectMapper();

    private ResponseContract() {}

    public static void assertShape(String contractName, MvcResult result) throws Exception {
        assertShape(contractName, MAPPER.readTree(result.getResponse().getContentAsString()));
    }

    public static void assertShape(String contractName, JsonNode body) {
        String divergence = divergence(contractName, load(contractName), keyPaths(body));
        if (divergence != null) {
            throw new AssertionError(divergence);
        }
    }

    /** Conjunto de caminhos de chave do JSON: raiz, campos e elementos de array (unidos). */
    static Set<String> keyPaths(JsonNode body) {
        Set<String> paths = new TreeSet<>();
        collect(body, "$", paths);
        return paths;
    }

    /** Mensagem de divergência, ou {@code null} quando os conjuntos são iguais. */
    static String divergence(String contractName, Set<String> expected, Set<String> actual) {
        Set<String> added = new TreeSet<>(actual);
        added.removeAll(expected);
        Set<String> missing = new TreeSet<>(expected);
        missing.removeAll(actual);
        if (added.isEmpty() && missing.isEmpty()) {
            return null;
        }
        return "Response contract '" + contractName + "' diverged from contracts/" + contractName + ".keys.\n"
                + "Keys in the response but NOT in the contract (new field?): " + added + "\n"
                + "Keys in the contract but NOT in the response (removed field?): " + missing + "\n"
                + "Minimization guard (#927): a response field exists only with a front consumer. "
                + "To change the shape deliberately, identify the front consumer of the new key, "
                + "update contracts/" + contractName + ".keys in the same PR and say so in the PR "
                + "description (see AGENTS.md).";
    }

    private static Set<String> load(String contractName) {
        String resource = "/contracts/" + contractName + ".keys";
        try (InputStream in = ResponseContract.class.getResourceAsStream(resource)) {
            if (in == null) {
                throw new AssertionError("Response contract file not found: src/test/resources" + resource + " (#927). "
                        + "Every contract test needs its versioned contract file.");
            }
            Set<String> keys = new TreeSet<>();
            new String(in.readAllBytes(), StandardCharsets.UTF_8)
                    .lines()
                    .map(String::trim)
                    .filter(line -> !line.isEmpty() && !line.startsWith("#"))
                    .forEach(keys::add);
            return keys;
        } catch (IOException e) {
            throw new IllegalStateException("Failed to read response contract " + resource, e);
        }
    }

    private static void collect(JsonNode node, String path, Set<String> paths) {
        paths.add(path);
        if (node.isObject()) {
            node.fields().forEachRemaining(entry -> collect(entry.getValue(), path + "." + entry.getKey(), paths));
        } else if (node.isArray()) {
            String elementPath = path + "[]";
            if (node.isEmpty()) {
                paths.add(elementPath);
            } else {
                for (JsonNode element : node) {
                    collect(element, elementPath, paths);
                }
            }
        }
    }
}
