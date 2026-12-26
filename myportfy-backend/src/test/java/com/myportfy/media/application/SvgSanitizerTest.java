package com.myportfy.media.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.myportfy.shared.domain.FileException;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;

class SvgSanitizerTest {

    private String sanitize(String svg) {
        return new String(SvgSanitizer.sanitize(svg.getBytes(StandardCharsets.UTF_8)), StandardCharsets.UTF_8);
    }

    @Test
    void svgLimpoEhPreservado() {
        String out = sanitize(
                """
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 40">
                  <rect x="0" y="0" width="100" height="40" rx="8" fill="#5CEBAE"/>
                  <text x="10" y="25" font-family="Montserrat" font-size="16">MP</text>
                </svg>""");
        assertThat(out).contains("viewBox=\"0 0 100 40\"").contains("#5CEBAE").contains("MP");
    }

    @Test
    void scriptEHandlersSaoRemovidos() {
        String out = sanitize(
                """
                <svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)">
                  <script>alert('xss')</script>
                  <rect width="10" height="10" onclick="alert(2)"/>
                  <a href="javascript:alert(3)"><circle r="5"/></a>
                </svg>""");
        assertThat(out.toLowerCase())
                .doesNotContain("script")
                .doesNotContain("onload")
                .doesNotContain("onclick")
                .doesNotContain("javascript:")
                .doesNotContain("alert");
        assertThat(out).contains("rect");
    }

    @Test
    void referenciasExternasSaoRemovidas() {
        String out = sanitize(
                """
                <svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
                  <image href="https://evil.example/track.png" width="10" height="10"/>
                  <use xlink:href="https://evil.example/sprite.svg#x"/>
                  <rect width="10" height="10" fill="url(https://evil.example/p)"/>
                  <style>@import url('https://evil.example/x.css');</style>
                </svg>""");
        assertThat(out).doesNotContain("evil.example");
    }

    @Test
    void referenciasInternasEDataRasterSaoMantidas() {
        String out = sanitize(
                """
                <svg xmlns="http://www.w3.org/2000/svg">
                  <defs><linearGradient id="g"><stop offset="0" stop-color="#5CEBAE"/></linearGradient></defs>
                  <rect width="10" height="10" fill="url(#g)"/>
                  <image href="data:image/png;base64,iVBORw0KGgo=" width="4" height="4"/>
                </svg>""");
        assertThat(out).contains("url(#g)").contains("data:image/png");
    }

    @Test
    void foreignObjectEAnimacaoSaoRemovidos() {
        String out = sanitize(
                """
                <svg xmlns="http://www.w3.org/2000/svg">
                  <foreignObject><body xmlns="http://www.w3.org/1999/xhtml">
                    <script>alert(1)</script></body></foreignObject>
                  <circle r="5"><animate attributeName="href" values="javascript:alert(1)"/></circle>
                </svg>""");
        assertThat(out.toLowerCase())
                .doesNotContain("foreignobject")
                .doesNotContain("animate")
                .doesNotContain("alert");
        assertThat(out).contains("circle");
    }

    @Test
    void doctypeComEntidadeExternaEhRecusado() {
        String xxe =
                """
                <?xml version="1.0"?>
                <!DOCTYPE svg [ <!ENTITY xxe SYSTEM "file:///etc/passwd"> ]>
                <svg xmlns="http://www.w3.org/2000/svg"><text>&xxe;</text></svg>""";
        assertThatThrownBy(() -> sanitize(xxe)).isInstanceOf(FileException.class);
    }

    @Test
    void naoSvgEhRecusado() {
        assertThatThrownBy(() -> sanitize("<html><body>oi</body></html>")).isInstanceOf(FileException.class);
        assertThatThrownBy(() -> sanitize("isto nao e xml")).isInstanceOf(FileException.class);
    }

    @Test
    void svgGrandeDemaisEhRecusado() {
        String big = "<svg xmlns=\"http://www.w3.org/2000/svg\"><!--" + "x".repeat(600 * 1024) + "--></svg>";
        assertThatThrownBy(() -> sanitize(big)).isInstanceOf(FileException.class);
    }

    @Test
    void cssEmbutidoEhRemovidoMesmoBenigno() {
        // Sem <style>/style na whitelist não há superfície para
        // bypass por escape/comentário; cor vem de atributo de
        // apresentação, que continua preservado.
        String out = sanitize(
                """
                <svg xmlns="http://www.w3.org/2000/svg">
                  <style>.logo { fill: #5CEBAE; }</style>
                  <rect class="logo" width="10" height="10" fill="#101522"
                        style="fill:#5CEBAE"/>
                </svg>""");
        assertThat(out).doesNotContain("<style").doesNotContain("style=").doesNotContain(".logo");
        assertThat(out).contains("fill=\"#101522\"");
    }

    @Test
    void bypassCssPorEscapeEComentarioNaoSobrevive() {
        String out = sanitize(
                """
                <svg xmlns="http://www.w3.org/2000/svg">
                  <style>@\\69mport 'https://evil.example/x.css';</style>
                  <style>@/**/import url(https://evil.example/y.css);</style>
                  <style>.a { fill: u\\72l(https://evil.example/z); }</style>
                  <rect width="10" height="10"
                        style="fill:u\\72l(https://evil.example/a)"/>
                  <rect width="10" height="10"
                        fill="u\\72l(https://evil.example/b)"/>
                  <rect width="10" height="10"
                        fill="url(/*x*/https://evil.example/c)"/>
                  <rect width="10" height="10"
                        style="width:expre/**/ssion(alert(1))"/>
                </svg>""");
        assertThat(out)
                .doesNotContain("evil.example")
                .doesNotContain("@import")
                .doesNotContain("expression")
                .doesNotContain("alert")
                .doesNotContain("\\");
        assertThat(out).contains("rect");
    }

    @Test
    void maisDe32UseEhRecusadoE32EhAceito() {
        String use = "<use href=\"#a\"/>";
        String base = "<svg xmlns=\"http://www.w3.org/2000/svg\">"
                + "<defs><rect id=\"a\" width=\"1\" height=\"1\"/></defs>%s</svg>";
        assertThat(sanitize(base.formatted(use.repeat(32)))).contains("<use");
        assertThatThrownBy(() -> sanitize(base.formatted(use.repeat(33)))).isInstanceOf(FileException.class);
    }
}
