package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

/**
 * Disponibilidade de username (#588): livre, ocupado, reservado e
 * inválido — e a mesma lista de reservados valendo no cadastro e na
 * troca de username do perfil.
 */
class UsernameAvailabilityIntegrationTest extends IntegrationTestSupport {

    @Test
    void livreOcupadoReservadoEInvalido() throws Exception {
        registerUser("dono-do-nome", "dono-do-nome@example.com");

        mockMvc.perform(get("/users/username-availability").param("username", "nome-livre-588"))
                .andExpect(status().isOk())
                // #926: sem o eco do nome consultado — só o booleano.
                .andExpect(jsonPath("$.username").doesNotExist())
                .andExpect(jsonPath("$.available").value(true));

        // Ocupado (a comparação ignora a caixa, como no cadastro).
        mockMvc.perform(get("/users/username-availability").param("username", "DONO-DO-NOME"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.available").value(false));

        // Reservado do produto: mesma resposta de ocupado.
        mockMvc.perform(get("/users/username-availability").param("username", "feed"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.available").value(false));
        mockMvc.perform(get("/users/username-availability").param("username", "Settings"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.available").value(false));

        // Formato inválido: false, sem detalhar o motivo.
        mockMvc.perform(get("/users/username-availability").param("username", "a"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.available").value(false));
        mockMvc.perform(get("/users/username-availability").param("username", "com espaço"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.available").value(false));
    }

    /**
     * Fronteira do mínimo de 3 caracteres (#944): nome de 2 caracteres
     * responde indisponível e o cadastro o recusa; o de 3 é aceito
     * nos dois caminhos.
     */
    @Test
    void usernameComDoisCaracteresEIndisponivelERecusadoNoCadastro() throws Exception {
        mockMvc.perform(get("/users/username-availability").param("username", "ab"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.available").value(false));

        String body =
                """
                {"fullName": "Nome Curto", "email": "curto@example.com",
                 "username": "ab", "birthDate": "2000-01-01", "gender": "MALE",
                 "password": {"password": "%s", "confirmPassword": "%s"}}
                """
                        .formatted(PASSWORD, PASSWORD);
        mockMvc.perform(post("/users").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isUnprocessableEntity());

        mockMvc.perform(get("/users/username-availability").param("username", "abc"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.available").value(true));
        registerUser("abc", "abc@example.com");
    }

    @Test
    void cadastroComNomeReservadoERecusado() throws Exception {
        String body =
                """
                {"fullName": "Nome Reservado", "email": "reservado@example.com",
                 "username": "feed", "birthDate": "2000-01-01", "gender": "MALE",
                 "password": {"password": "%s", "confirmPassword": "%s"}}
                """
                        .formatted(PASSWORD, PASSWORD);
        mockMvc.perform(post("/users").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isUnprocessableEntity());
    }

    /**
     * Rotas reais que faltavam na lista de reservados (#962):
     * {@code /forgot}, {@code /test}, {@code /reativar-conta} e o
     * prefixo {@code /reset-password/:token} eram registráveis como
     * username. Disponibilidade e cadastro recusam os quatro, pelo
     * mesmo caminho dos reservados antigos.
     */
    @Test
    void rotasDoProdutoSaoReservadas() throws Exception {
        List<String> rotas = List.of("forgot", "test", "reativar-conta", "reset-password");
        for (String rota : rotas) {
            mockMvc.perform(get("/users/username-availability").param("username", rota))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.available").value(false));

            String body =
                    """
                    {"fullName": "Nome Rota", "email": "%s@example.com",
                     "username": "%s", "birthDate": "2000-01-01", "gender": "MALE",
                     "password": {"password": "%s", "confirmPassword": "%s"}}
                    """
                            .formatted(rota, rota, PASSWORD, PASSWORD);
            mockMvc.perform(post("/users")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().isUnprocessableEntity());
        }
    }

    @Test
    void trocaDeUsernameParaReservadoERecusada() throws Exception {
        LoginResult login = registerConfirmAndLogin("troca-588", "troca-588@example.com");
        String body = """
                {"fullName": "Troca Quinhentos", "username": "editor"}
                """;
        mockMvc.perform(put("/users/me")
                        .cookie(login.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isConflict());
    }
}
