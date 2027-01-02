package com.myportfy.account.domain;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.util.Locale;
import java.util.Set;

/**
 * Escolha de avatar da conta (#1166): o documento JSON guardado em
 * {@code _user.avatar_choice}. Duas formas, sempre validadas contra
 * as listas fechadas da biblioteca Personas by Draftbit (as mesmas
 * que o front usa para montar o SVG no cliente):
 *
 * <ul>
 *   <li>{@code {"kind":"PERSONA","id":"f3"}}: um dos 24 avatares da
 *       galeria (f1..f8, m1..m8, n1..n8);
 *   <li>{@code {"kind":"CUSTOM", ...}}: os parâmetros do montador
 *       (pele, cabelo, cores, olhos, boca, barba e roupa).
 * </ul>
 *
 * <p>A forma persistida é sempre a canônica produzida por {@link
 * #canonicalize(String)}: chaves em ordem fixa, cores em maiúsculas
 * e nenhum campo fora da lista. String vazia ou nula significa "sem
 * escolha" (avatar padrão, a bolinha).
 */
public final class AvatarChoice {

    private AvatarChoice() {}

    private static final ObjectMapper MAPPER = new ObjectMapper();

    private static final Set<String> PERSONA_IDS = Set.of(
            "f1", "f2", "f3", "f4", "f5", "f6", "f7", "f8", "m1", "m2", "m3", "m4", "m5", "m6", "m7", "m8", "n1", "n2",
            "n3", "n4", "n5", "n6", "n7", "n8");

    private static final Set<String> SKIN_COLORS = Set.of("FFDFC4", "F2AD9B", "E4A070", "B16A5B", "92594B", "623D36");

    private static final Set<String> HAIR_STYLES = Set.of(
            "Shortcombover",
            "Long",
            "Bobcut",
            "Buzzcut",
            "Curlybun",
            "Pigtails",
            "Mohawk",
            "Fade",
            "Extralong",
            "Bald");

    private static final Set<String> HAIR_COLORS = Set.of("362C47", "6C4545", "F2C94C", "F29C65", "DEE1F5", "979FB0");

    private static final Set<String> EYES = Set.of("Open", "Happy", "Wink", "Glasses", "Sunglasses", "Sleepy");

    private static final Set<String> MOUTHS = Set.of("Smile", "Bigsmile", "Grin", "Smirk", "Laugh", "Frown");

    private static final Set<String> FACIAL_HAIR = Set.of("None", "Shadow", "Mustache", "BeardMustache", "Goatee");

    private static final Set<String> BODY_STYLES = Set.of("Hoodie", "Round", "Square", "Checkered", "Stripes", "Oval");

    private static final Set<String> BODY_COLORS = Set.of("54D7C7", "456DFF", "F55D81", "F3B63A", "3E4E7C", "6DBB58");

    /**
     * Devolve a forma canônica da escolha, ou {@code null} quando a
     * entrada é nula ou vazia (sem escolha). Lança {@link
     * IllegalArgumentException} para qualquer documento fora das
     * listas fechadas.
     */
    public static String canonicalize(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        JsonNode root;
        try {
            root = MAPPER.readTree(raw);
        } catch (JsonProcessingException invalidJson) {
            throw new IllegalArgumentException("Avatar choice is not valid JSON.", invalidJson);
        }
        if (root == null || !root.isObject()) {
            throw new IllegalArgumentException("Avatar choice must be a JSON object.");
        }
        String kind = requiredText(root, "kind");
        ObjectNode canonical = MAPPER.createObjectNode();
        switch (kind) {
            case "PERSONA" -> {
                String id = requiredText(root, "id").toLowerCase(Locale.ROOT);
                if (!PERSONA_IDS.contains(id)) {
                    throw new IllegalArgumentException("Unknown persona avatar id: " + id);
                }
                canonical.put("kind", "PERSONA");
                canonical.put("id", id);
            }
            case "CUSTOM" -> {
                canonical.put("kind", "CUSTOM");
                canonical.put("skinColor", color(root, "skinColor", SKIN_COLORS));
                canonical.put("hair", option(root, "hair", HAIR_STYLES));
                canonical.put("hairColor", color(root, "hairColor", HAIR_COLORS));
                canonical.put("eyes", option(root, "eyes", EYES));
                canonical.put("mouth", option(root, "mouth", MOUTHS));
                canonical.put("facialHair", option(root, "facialHair", FACIAL_HAIR));
                canonical.put("body", option(root, "body", BODY_STYLES));
                canonical.put("bodyColor", color(root, "bodyColor", BODY_COLORS));
            }
            default -> throw new IllegalArgumentException("Unknown avatar choice kind: " + kind);
        }
        try {
            return MAPPER.writeValueAsString(canonical);
        } catch (JsonProcessingException impossible) {
            throw new IllegalStateException("Could not serialize the canonical avatar choice.", impossible);
        }
    }

    /** Verdadeiro quando a entrada é vazia (sem escolha) ou válida. */
    public static boolean isValid(String raw) {
        try {
            canonicalize(raw);
            return true;
        } catch (IllegalArgumentException invalid) {
            return false;
        }
    }

    private static String requiredText(JsonNode root, String field) {
        JsonNode node = root.get(field);
        if (node == null || !node.isTextual() || node.asText().isBlank()) {
            throw new IllegalArgumentException("Avatar choice field is missing: " + field);
        }
        return node.asText();
    }

    private static String option(JsonNode root, String field, Set<String> allowed) {
        String value = requiredText(root, field);
        if (!allowed.contains(value)) {
            throw new IllegalArgumentException("Unknown avatar choice value for " + field + ": " + value);
        }
        return value;
    }

    private static String color(JsonNode root, String field, Set<String> allowed) {
        String value = requiredText(root, field).toUpperCase(Locale.ROOT);
        if (!allowed.contains(value)) {
            throw new IllegalArgumentException("Unknown avatar choice color for " + field + ": " + value);
        }
        return value;
    }
}
