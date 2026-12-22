package com.myportfy.media.application;

import com.myportfy.shared.domain.FileException;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;
import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilder;
import javax.xml.parsers.DocumentBuilderFactory;
import javax.xml.transform.OutputKeys;
import javax.xml.transform.Transformer;
import javax.xml.transform.TransformerFactory;
import javax.xml.transform.dom.DOMSource;
import javax.xml.transform.stream.StreamResult;
import org.w3c.dom.Attr;
import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.NamedNodeMap;
import org.w3c.dom.Node;
import org.w3c.dom.NodeList;

/**
 * Sanitiza SVG enviado pelo usuário antes de hospedar/servir.
 *
 * SVG é XML executável: sem tratamento, um arquivo com script,
 * referência externa ou handler de evento viraria XSS no navegador de
 * quem visita o portfólio (ou rastreamento por imagem externa). A
 * defesa é whitelist, não blacklist:
 *
 * - parser endurecido: DOCTYPE proibido (sem entidade externa/XXE nem
 *   expansão de entidade), sem XInclude;
 * - só elementos gráficos conhecidos sobrevivem (script, foreignObject,
 *   animate/set, handler etc. são removidos com a subárvore);
 * - atributos de evento (on*) e qualquer atributo fora da whitelist
 *   são removidos;
 * - href/xlink:href só para fragmento interno (#id) ou imagem raster
 *   embutida (data:image/png|jpeg|webp); referência externa sai;
 * - url(...) em atributo só para fragmento interno;
 * - CSS embutido não sobrevive: elemento <style> e atributo style
 *   ficam fora da whitelist (logo legítima usa atributo de
 *   apresentação), o que elimina a superfície de bypass por escape
 *   CSS/comentário em @import, url() externa e expression;
 * - no máximo 32 elementos <use> (teto contra amplificação vetorial).
 *
 * O resultado é serializado de volta; arquivo que não é SVG válido é
 * recusado com {@link FileException}.
 */
public final class SvgSanitizer {

    /** Teto do SVG: logo vetorial legítima é pequena; acima disso é abuso. */
    public static final long MAX_SVG_SIZE_BYTES = 512L * 1024;

    /** Teto de <use>: acima disso é amplificação, não logo. */
    static final int MAX_USE_ELEMENTS = 32;

    private static final Set<String> ALLOWED_ELEMENTS = Set.of(
            "svg",
            "g",
            "defs",
            "title",
            "desc",
            "path",
            "rect",
            "circle",
            "ellipse",
            "line",
            "polyline",
            "polygon",
            "text",
            "tspan",
            "textpath",
            "lineargradient",
            "radialgradient",
            "stop",
            "clippath",
            "mask",
            "pattern",
            "use",
            "image",
            "symbol",
            "marker");

    /** Atributos gráficos/geométricos seguros (comparados em minúsculas). */
    private static final Set<String> ALLOWED_ATTRIBUTES = Set.of(
            "id",
            "class",
            "transform",
            "opacity",
            "color",
            "visibility",
            "display",
            "overflow",
            "x",
            "y",
            "x1",
            "y1",
            "x2",
            "y2",
            "cx",
            "cy",
            "r",
            "rx",
            "ry",
            "width",
            "height",
            "viewbox",
            "preserveaspectratio",
            "xmlns",
            "xmlns:xlink",
            "version",
            "d",
            "points",
            "pathlength",
            "fill",
            "fill-opacity",
            "fill-rule",
            "stroke",
            "stroke-width",
            "stroke-opacity",
            "stroke-linecap",
            "stroke-linejoin",
            "stroke-miterlimit",
            "stroke-dasharray",
            "stroke-dashoffset",
            "clip-path",
            "clip-rule",
            "mask",
            "filter",
            "flood-color",
            "flood-opacity",
            "stop-color",
            "stop-opacity",
            "offset",
            "gradientunits",
            "gradienttransform",
            "spreadmethod",
            "patternunits",
            "patterntransform",
            "patterncontentunits",
            "maskunits",
            "maskcontentunits",
            "clippathunits",
            "font-family",
            "font-size",
            "font-weight",
            "font-style",
            "letter-spacing",
            "text-anchor",
            "dominant-baseline",
            "alignment-baseline",
            "baseline-shift",
            "textlength",
            "lengthadjust",
            "startoffset",
            "side",
            "method",
            "spacing",
            "marker-start",
            "marker-mid",
            "marker-end",
            "markerwidth",
            "markerheight",
            "markerunits",
            "refx",
            "refy",
            "orient",
            "href",
            "xlink:href",
            "aria-label",
            "role",
            "focusable",
            "tabindex");

    private static final Pattern CSS_URL =
            Pattern.compile("url\\(\\s*['\"]?([^'\")]+)['\"]?\\s*\\)", Pattern.CASE_INSENSITIVE);

    private SvgSanitizer() {}

    /** Valida e devolve os bytes do SVG já sanitizado (UTF-8). */
    public static byte[] sanitize(byte[] bytes) {
        if (bytes == null || bytes.length == 0) {
            throw new FileException("O arquivo SVG está vazio.");
        }
        if (bytes.length > MAX_SVG_SIZE_BYTES) {
            throw new FileException("O SVG da logo deve ter no máximo 512KB.");
        }
        Document document = parse(bytes);
        Element root = document.getDocumentElement();
        if (root == null || !"svg".equalsIgnoreCase(localName(root))) {
            throw new FileException("O conteúdo do arquivo não é um SVG válido.");
        }
        cleanElement(root, new int[1]);
        return serialize(document);
    }

    private static Document parse(byte[] bytes) {
        try {
            DocumentBuilderFactory factory = DocumentBuilderFactory.newInstance();
            factory.setNamespaceAware(true);
            // Sem DOCTYPE não há entidade (interna ou externa) para
            // expandir: XXE e billion-laughs morrem na porta.
            factory.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
            factory.setFeature("http://xml.org/sax/features/external-general-entities", false);
            factory.setFeature("http://xml.org/sax/features/external-parameter-entities", false);
            factory.setFeature("http://apache.org/xml/features/nonvalidating/load-external-dtd", false);
            factory.setXIncludeAware(false);
            factory.setExpandEntityReferences(false);
            factory.setAttribute(XMLConstants.ACCESS_EXTERNAL_DTD, "");
            factory.setAttribute(XMLConstants.ACCESS_EXTERNAL_SCHEMA, "");
            DocumentBuilder builder = factory.newDocumentBuilder();
            return builder.parse(new ByteArrayInputStream(bytes));
        } catch (FileException e) {
            throw e;
        } catch (Exception e) {
            throw new FileException("O conteúdo do arquivo não é um SVG válido.");
        }
    }

    private static void cleanElement(Element element, int[] useCount) {
        cleanAttributes(element);

        if ("use".equals(localName(element).toLowerCase(Locale.ROOT)) && ++useCount[0] > MAX_USE_ELEMENTS) {
            throw new FileException("O SVG da logo deve ter no máximo " + MAX_USE_ELEMENTS + " elementos <use>.");
        }

        List<Node> toRemove = new ArrayList<>();
        NodeList children = element.getChildNodes();
        for (int i = 0; i < children.getLength(); i++) {
            Node child = children.item(i);
            if (child.getNodeType() == Node.ELEMENT_NODE) {
                Element childElement = (Element) child;
                if (!ALLOWED_ELEMENTS.contains(localName(childElement).toLowerCase(Locale.ROOT))) {
                    toRemove.add(child);
                } else {
                    cleanElement(childElement, useCount);
                }
            } else if (child.getNodeType() != Node.TEXT_NODE && child.getNodeType() != Node.CDATA_SECTION_NODE) {
                // Comentário/PI etc. não têm função gráfica: fora.
                toRemove.add(child);
            }
        }
        toRemove.forEach(element::removeChild);
    }

    private static void cleanAttributes(Element element) {
        NamedNodeMap attributes = element.getAttributes();
        List<String> toRemove = new ArrayList<>();
        for (int i = 0; i < attributes.getLength(); i++) {
            Attr attr = (Attr) attributes.item(i);
            String name = attr.getName().toLowerCase(Locale.ROOT);
            String value = attr.getValue() == null ? "" : attr.getValue().trim();
            boolean keep =
                    ALLOWED_ATTRIBUTES.contains(name) && !name.startsWith("on") && isSafeAttributeValue(name, value);
            if (!keep) {
                toRemove.add(attr.getName());
            }
        }
        toRemove.forEach(element::removeAttribute);
    }

    private static boolean isSafeAttributeValue(String name, String value) {
        // Escape CSS (contrabarra) e comentário (/*) só servem para
        // disfarçar palavra-chave/função dos filtros literais abaixo
        // (ex.: fill="u\\72l(https://...)"): atributo legítimo de
        // logo não usa nenhum dos dois.
        if (value.contains("\\") || value.contains("/*")) {
            return false;
        }
        String lower = value.toLowerCase(Locale.ROOT).replaceAll("\\s+", "");
        if (lower.contains("javascript:") || lower.contains("vbscript:") || lower.contains("data:text/html")) {
            return false;
        }
        if ("href".equals(name) || "xlink:href".equals(name)) {
            // Só fragmento interno (use/gradiente) ou raster embutido.
            return value.startsWith("#")
                    || lower.startsWith("data:image/png")
                    || lower.startsWith("data:image/jpeg")
                    || lower.startsWith("data:image/webp");
        }
        // fill/stroke/clip-path/mask/marker etc.: url(...) só interna.
        return !hasExternalCssUrl(value);
    }

    private static boolean hasExternalCssUrl(String value) {
        var matcher = CSS_URL.matcher(value);
        while (matcher.find()) {
            if (!matcher.group(1).trim().startsWith("#")) {
                return true;
            }
        }
        return false;
    }

    private static String localName(Node node) {
        return node.getLocalName() != null ? node.getLocalName() : node.getNodeName();
    }

    private static byte[] serialize(Document document) {
        try {
            TransformerFactory factory = TransformerFactory.newInstance();
            factory.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
            factory.setAttribute(XMLConstants.ACCESS_EXTERNAL_DTD, "");
            factory.setAttribute(XMLConstants.ACCESS_EXTERNAL_STYLESHEET, "");
            Transformer transformer = factory.newTransformer();
            transformer.setOutputProperty(OutputKeys.ENCODING, "UTF-8");
            transformer.setOutputProperty(OutputKeys.OMIT_XML_DECLARATION, "no");
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            transformer.transform(new DOMSource(document), new StreamResult(out));
            return out.toString(StandardCharsets.UTF_8).getBytes(StandardCharsets.UTF_8);
        } catch (Exception e) {
            throw new FileException("Não foi possível processar o SVG enviado.");
        }
    }
}
