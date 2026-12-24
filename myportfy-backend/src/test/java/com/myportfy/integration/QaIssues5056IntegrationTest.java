package com.myportfy.integration;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.account.domain.User;
import com.myportfy.authentication.infrastructure.security.JwtTokenService;
import com.myportfy.content.domain.Category;
import com.myportfy.content.infrastructure.CategoryRepository;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;

/**
 * Correções de QA das issues #50 a #56 (parte back-end).
 */
class QaIssues5056IntegrationTest extends IntegrationTestSupport {

    @Autowired
    private CategoryRepository categoryRepository;

    // ---------- #52: login inválido -> 401 padronizado ----------

    @Test
    void loginInvalidoRetorna401ComCorpoPadronizado() throws Exception {
        registerUser("maria", "maria@example.com");

        // Usuário inexistente, senha errada, corpo malformado e campos em
        // branco: sempre o mesmo 401 genérico, sem vazar qual campo falhou.
        String[] bodies = {
            "{\"username\": \"ninguem\", \"password\": \"Senha123\"}",
            "{\"username\": \"maria\", \"password\": \"Errada123\"}",
            "{\"username\": \"maria@example.com\", \"password\": \"Errada123\"}",
            "{\"username\": \"\", \"password\": \"\"}",
            "isto nao e json"
        };
        for (String body : bodies) {
            mockMvc.perform(post("/login")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.timeStamp").isNotEmpty())
                    .andExpect(jsonPath("$.status").value("UNAUTHORIZED"))
                    .andExpect(jsonPath("$.statusCode").value(401))
                    .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"))
                    .andExpect(jsonPath("$.message").value("Usuário ou senha incorretos."))
                    .andExpect(jsonPath("$.path").value("/login"));
        }
    }

    // ---------- #54: logout idempotente ----------

    @Test
    void logoutSemCookieOuComTokenInvalidoRetorna204ELimpaCookie() throws Exception {
        mockMvc.perform(post("/auth/logout"))
                .andExpect(status().isNoContent())
                .andExpect(header().string(HttpHeaders.SET_COOKIE, containsString("Max-Age=0")));

        mockMvc.perform(post("/auth/logout").cookie(new Cookie(JwtTokenService.COOKIE_NAME, "token-invalido")))
                .andExpect(status().isNoContent())
                .andExpect(header().string(HttpHeaders.SET_COOKIE, containsString("Max-Age=0")));

        // Repetir o logout também é 204.
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");
        mockMvc.perform(post("/auth/logout").cookie(login.cookie())).andExpect(status().isNoContent());
        mockMvc.perform(post("/auth/logout")).andExpect(status().isNoContent());
    }

    // ---------- #50: publicar sem e-mail confirmado + reenvio ----------

    @Test
    void publicarSemEmailConfirmadoRetorna403DistinguivelEMantemSessao() throws Exception {
        registerUser("maria", "maria@example.com");
        LoginResult login = login("maria"); // login funciona sem confirmar

        mockMvc.perform(post("/posts")
                        .cookie(login.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\": \"Oi\", \"content\": \"Primeiro post\", \"categoriesId\": []}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.statusCode").value(403))
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_CONFIRMED"))
                .andExpect(jsonPath("$.message").value("Você precisa confirmar seu e-mail para fazer postagens."))
                .andExpect(jsonPath("$.path").value("/posts"));

        // A sessão continua válida depois do 403.
        mockMvc.perform(get("/users/me").cookie(login.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.emailConfirmed").value(false));
    }

    @Test
    void reenvioDeConfirmacaoParaLogadoE409SeJaConfirmado() throws Exception {
        registerUser("maria", "maria@example.com");
        LoginResult login = login("maria");
        clearInvocations(emailService);

        mockMvc.perform(post("/auth/resend-confirmation").cookie(login.cookie()))
                .andExpect(status().isNoContent());
        verify(emailService).sendAccountConfirmation(any(User.class));

        confirmAccount("maria");
        mockMvc.perform(post("/auth/resend-confirmation").cookie(login.cookie()))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("EMAIL_ALREADY_CONFIRMED"))
                .andExpect(jsonPath("$.message").value("Seu e-mail já foi confirmado."));

        // Sem autenticação continua negado.
        mockMvc.perform(post("/auth/resend-confirmation")).andExpect(status().isUnauthorized());
    }

    // ---------- #53/#57: validação do portfólio ----------

    private String portfolioJson(
            String displayName, String headline, String photoUrl, String imageUrl, String linkUrl) {
        return """
                {
                  "displayName": "%s",
                  "headline": "%s",
                  "bio": "",
                  "photoUrl": "%s",
                  "accentColor": "",
                  "sections": [
                    {"type": "PROJECTS", "title": "Projetos", "visible": true, "sortOrder": 0,
                     "items": [{"title": "Projeto X", "imageUrl": "%s", "linkUrl": "%s", "sortOrder": 0}]}
                  ]
                }
                """
                .formatted(displayName, headline, photoUrl, imageUrl, linkUrl);
    }

    @Test
    void salvarPortfolioValidaNomeHeadlineEUrls() throws Exception {
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");

        // Campos opcionais vazios continuam aceitos.
        mockMvc.perform(put("/templates/me")
                        .cookie(login.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(portfolioJson("Maria Dev", "", "", "", "")))
                .andExpect(status().isOk());

        // displayName em branco -> 422
        mockMvc.perform(put("/templates/me")
                        .cookie(login.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(portfolioJson("   ", "", "", "", "")))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.statusCode").value(422))
                .andExpect(jsonPath("$.errors[*].fieldName", hasItem("displayName")));

        // photoUrl com esquema perigoso -> 422
        mockMvc.perform(put("/templates/me")
                        .cookie(login.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(portfolioJson("Maria Dev", "", "javascript:alert(1)", "", "")))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errors[*].fieldName", hasItem("photoUrl")));

        // imageUrl/linkUrl de item com esquema perigoso -> 422
        mockMvc.perform(put("/templates/me")
                        .cookie(login.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(portfolioJson(
                                "Maria Dev",
                                "",
                                "https://example.com/foto.png",
                                "data:text/html;base64,PHNjcmlwdD4=",
                                "javascript:alert(1)")))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errors[*].fieldName", hasItem("sections[0].items[0].imageUrl")))
                .andExpect(jsonPath("$.errors[*].fieldName", hasItem("sections[0].items[0].linkUrl")));

        // headline acima de 120 caracteres -> 422
        mockMvc.perform(put("/templates/me")
                        .cookie(login.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(portfolioJson("Maria Dev", "a".repeat(121), "", "", "")))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errors[*].fieldName", hasItem("headline")));
    }

    // ---------- #51: perfil/configurações ----------

    @Test
    void getMeRetornaDadosDoLogadoEExigeAutenticacao() throws Exception {
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");

        mockMvc.perform(get("/users/me").cookie(login.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("maria"))
                .andExpect(jsonPath("$.fullName").value("Maria Silva"))
                .andExpect(jsonPath("$.email").value("maria@example.com"))
                // Sem foto padrão fixa: null (omitido) até enviar uma foto;
                // o front escolhe o avatar pelo gênero.
                .andExpect(jsonPath("$.profilePictureURL").doesNotExist())
                .andExpect(jsonPath("$.gender").value("FEMALE"))
                .andExpect(jsonPath("$.emailConfirmed").value(true));

        mockMvc.perform(get("/users/me")).andExpect(status().isUnauthorized());
        mockMvc.perform(put("/users/me")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\": \"Maria Dev\"}"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(
                        put("/users/me/password")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(
                                        "{\"currentPassword\": \"Senha@123\", \"newPassword\": \"NovaSenha@1\", \"confirmPassword\": \"NovaSenha@1\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void putMeEditaPerfilComValidacaoTrocaUsernameERejeitaEmailConfirmado() throws Exception {
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");

        mockMvc.perform(
                        put("/users/me")
                                .cookie(login.cookie())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(
                                        """
                                {"fullName": "Maria Desenvolvedora", "birthDate": "1995-04-12",
                                 "gender": "OTHER", "username": "outra", "email": "maria@example.com"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fullName").value("Maria Desenvolvedora"))
                .andExpect(jsonPath("$.birthDate").value("1995-04-12"))
                .andExpect(jsonPath("$.gender").value("OTHER"))
                // Username livre é trocado; e-mail segue o atual.
                .andExpect(jsonPath("$.username").value("outra"))
                .andExpect(jsonPath("$.email").value("maria@example.com"));

        // E-mail já confirmado não pode ser trocado por este endpoint: 422.
        mockMvc.perform(
                        put("/users/me")
                                .cookie(login.cookie())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(
                                        """
                                {"fullName": "Maria Desenvolvedora", "email": "outra@example.com"}
                                """))
                .andExpect(status().isUnprocessableEntity());

        // Nome em branco e data futura -> 422 padronizado.
        mockMvc.perform(put("/users/me")
                        .cookie(login.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\": \"  \"}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errors[*].fieldName", hasItem("fullName")));
        mockMvc.perform(put("/users/me")
                        .cookie(login.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\": \"Maria Silva\", \"birthDate\": \"2099-01-01\"}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errors[*].fieldName", hasItem("birthDate")));
    }

    @Test
    void trocarSenhaExigeAtualCorretaERegrasDaNova() throws Exception {
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");

        // Senha atual errada -> 401 distinguível.
        mockMvc.perform(
                        put("/users/me/password")
                                .cookie(login.cookie())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(
                                        "{\"currentPassword\": \"Errada123\", \"newPassword\": \"NovaSenha@1\", \"confirmPassword\": \"NovaSenha@1\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_CURRENT_PASSWORD"))
                .andExpect(jsonPath("$.message").value("A senha atual está incorreta."));

        // Nova senha fraca ou confirmação divergente -> 422.
        mockMvc.perform(
                        put("/users/me/password")
                                .cookie(login.cookie())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(
                                        "{\"currentPassword\": \"Senha@123\", \"newPassword\": \"senhafraca\", \"confirmPassword\": \"senhafraca\"}"))
                .andExpect(status().isUnprocessableEntity());
        mockMvc.perform(
                        put("/users/me/password")
                                .cookie(login.cookie())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(
                                        "{\"currentPassword\": \"Senha@123\", \"newPassword\": \"NovaSenha@1\", \"confirmPassword\": \"NovaSenha@2\"}"))
                .andExpect(status().isUnprocessableEntity());

        // Sucesso: 204, senha antiga para de funcionar e a nova loga.
        mockMvc.perform(
                        put("/users/me/password")
                                .cookie(login.cookie())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(
                                        "{\"currentPassword\": \"Senha@123\", \"newPassword\": \"NovaSenha@1\", \"confirmPassword\": \"NovaSenha@1\"}"))
                .andExpect(status().isNoContent());
        mockMvc.perform(post("/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\": \"maria\", \"password\": \"Senha@123\"}"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\": \"maria\", \"password\": \"NovaSenha@1\"}"))
                .andExpect(status().isOk());
    }

    // ---------- #56: busca + categoria no feed ----------

    private void createPost(LoginResult login, String title, String content, Long categoryId) throws Exception {
        String body = """
                {"title": "%s", "content": "%s", "categoriesId": [%d]}
                """
                .formatted(title, content, categoryId);
        mockMvc.perform(post("/posts")
                        .cookie(login.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated());
    }

    @Test
    void listarPostsComBuscaECategoriaCombinaveis() throws Exception {
        LoginResult login = registerConfirmAndLogin("maria", "maria@example.com");
        Long projetosId =
                categoryRepository.saveAndFlush(new Category("Projetos")).getId();
        Long feedbackId =
                categoryRepository.saveAndFlush(new Category("Feedback")).getId();
        createPost(login, "Meu portfolio de projeto", "conteudo um", projetosId);
        createPost(login, "Pedido de opiniao", "quero feedback neste layout", feedbackId);
        createPost(login, "Projeto secreto", "conteudo tres", feedbackId);

        // Sem parâmetros: listagem completa, cursor sem proxima pagina.
        mockMvc.perform(get("/posts").cookie(login.cookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(3))
                .andExpect(jsonPath("$.nextCursor").value(org.hamcrest.Matchers.nullValue()));
        // size=2: pagina cheia e cursor para a proxima (sem COUNT/total).
        mockMvc.perform(get("/posts").cookie(login.cookie()).param("size", "2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(2))
                .andExpect(jsonPath("$.nextCursor").isNotEmpty());

        // Busca textual (search e alias q), sem diferenciar maiúsculas.
        mockMvc.perform(get("/posts").cookie(login.cookie()).param("search", "PORTFOLIO"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].title").value("Meu portfolio de projeto"));
        mockMvc.perform(get("/posts").cookie(login.cookie()).param("q", "feedback"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].title").value("Pedido de opiniao"));

        // Categoria por nome (chips do front) e por id.
        mockMvc.perform(get("/posts").cookie(login.cookie()).param("category", "Projetos"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1));
        mockMvc.perform(get("/posts").cookie(login.cookie()).param("categoryId", feedbackId.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(2));

        // Busca + categoria combinados.
        mockMvc.perform(get("/posts")
                        .cookie(login.cookie())
                        .param("search", "projeto")
                        .param("category", "Feedback"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].title").value("Projeto secreto"));
        mockMvc.perform(get("/posts")
                        .cookie(login.cookie())
                        .param("search", "projeto")
                        .param("categoryId", projetosId.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].title").value("Meu portfolio de projeto"));
    }
}
