package com.myportfy.authentication.infrastructure.oauth;

import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.util.HtmlUtils;

/**
 * Página de autorização do provedor falso (perfis test/e2e): sem
 * parâmetros de cenário, mostra as opções; com {@code email},
 * emite o código do perfil escolhido e volta ao callback. Existe
 * só para testes de integração e para a jornada E2E — nunca é
 * registrada nos perfis dev/produção.
 */
@RestController
@RequestMapping("auth/fake-provider")
@Profile({"test", "e2e"})
public class FakeProviderController {

    private final FakeExternalProviderAdapter fake;

    public FakeProviderController(FakeExternalProviderAdapter fake) {
        this.fake = fake;
    }

    @GetMapping("/authorize")
    public void authorize(
            @RequestParam String state,
            @RequestParam(name = "redirect_uri") String redirectUri,
            @RequestParam(name = "code_challenge") String codeChallenge,
            @RequestParam(required = false) String email,
            @RequestParam(required = false) String name,
            @RequestParam(required = false) String sub,
            @RequestParam(required = false) Boolean verified,
            HttpServletResponse response)
            throws IOException {
        if (email == null) {
            response.setContentType("text/html;charset=UTF-8");
            response.getWriter().write(page(state, redirectUri, codeChallenge));
            return;
        }
        FakeExternalProviderAdapter.FakeCode payload = new FakeExternalProviderAdapter.FakeCode(
                sub == null || sub.isBlank() ? "fake-" + email : sub,
                name == null || name.isBlank() ? "Pessoa Fake" : name,
                email,
                Boolean.TRUE.equals(verified),
                null,
                codeChallenge);
        String separator = redirectUri.contains("?") ? "&" : "?";
        response.sendRedirect(
                redirectUri + separator + "code=" + encode(fake.issueCode(payload)) + "&state=" + encode(state));
    }

    private static String page(String state, String redirectUri, String codeChallenge) {
        String hidden = "<input type=\"hidden\" name=\"state\" value=\"" + esc(state) + "\">"
                + "<input type=\"hidden\" name=\"redirect_uri\" value=\"" + esc(redirectUri) + "\">"
                + "<input type=\"hidden\" name=\"code_challenge\" value=\"" + esc(codeChallenge) + "\">";
        return "<!doctype html><html lang=\"pt-BR\"><head><meta charset=\"utf-8\">"
                + "<title>Provedor falso</title></head><body>"
                + "<h1>Provedor falso de testes</h1>"
                + "<form method=\"get\">"
                + hidden
                + "<label>E-mail <input name=\"email\" type=\"email\" required></label>"
                + "<label>Nome <input name=\"name\" type=\"text\"></label>"
                + "<label>Identificador <input name=\"sub\" type=\"text\"></label>"
                + "<label>E-mail verificado <input name=\"verified\" type=\"checkbox\" value=\"true\"></label>"
                + "<button type=\"submit\">Continuar</button>"
                + "</form></body></html>";
    }

    private static String esc(String value) {
        return HtmlUtils.htmlEscape(value == null ? "" : value);
    }

    private static String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }
}
