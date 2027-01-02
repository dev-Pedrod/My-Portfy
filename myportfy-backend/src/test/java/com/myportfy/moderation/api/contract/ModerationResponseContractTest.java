package com.myportfy.moderation.api.contract;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.myportfy.account.domain.Role;
import com.myportfy.account.domain.User;
import com.myportfy.integration.IntegrationTestSupport;
import com.myportfy.shared.api.contract.ResponseContract;
import java.util.HashSet;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Contratos de forma das respostas de moderação (#927): a fila do
 * admin, o log do caso e as denúncias do próprio usuário. A fixture
 * cria a denúncia de verdade e age sobre o caso para o log existir.
 * Ver {@link ResponseContract}.
 */
class ModerationResponseContractTest extends IntegrationTestSupport {

    private final ObjectMapper objectMapper = new ObjectMapper();

    private record Cena(LoginResult autor, LoginResult denunciante, LoginResult admin, String postId) {}

    private Cena cenaComDenuncia() throws Exception {
        LoginResult autor = registerConfirmAndLogin("c927mautor", "c927mautor@example.com");
        LoginResult denunciante = registerConfirmAndLogin("c927mdenun", "c927mdenun@example.com");
        registerUser("c927madmin", "c927madmin@example.com");
        confirmAccount("c927madmin");
        User adminUser = userRepository.findByUsernameIgnoreCase("c927madmin");
        adminUser.setRoles(new HashSet<>(Set.of(Role.USER, Role.ADMIN)));
        userRepository.saveAndFlush(adminUser);
        entityManager.flush();
        entityManager.clear();
        LoginResult admin = login("c927madmin");

        MvcResult created = mockMvc.perform(post("/posts")
                        .cookie(autor.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post denunciavel\",\"content\":\"Conteudo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String postId = created.getResponse().getContentAsString();
        mockMvc.perform(post("/reports")
                        .cookie(denunciante.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetType\":\"POST\",\"targetPublicId\":\"" + postId
                                + "\",\"reason\":\"SPAM\",\"details\":\"detalhe\"}"))
                .andExpect(status().isNoContent());
        return new Cena(autor, denunciante, admin, postId);
    }

    private JsonNode fila(LoginResult admin) throws Exception {
        MvcResult result = mockMvc.perform(get("/moderation/cases").cookie(admin.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString());
    }

    @Test
    void filaDeCasos() throws Exception {
        Cena cena = cenaComDenuncia();

        MvcResult result = mockMvc.perform(
                        get("/moderation/cases").cookie(cena.admin().cookie()))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("moderation-cases", result);
    }

    @Test
    void logDoCaso() throws Exception {
        Cena cena = cenaComDenuncia();
        String casePublicId =
                fila(cena.admin()).get("items").get(0).get("publicId").asText();
        mockMvc.perform(post("/moderation/cases/" + casePublicId + "/dismiss")
                        .cookie(cena.admin().cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Sem violacao\"}"))
                .andExpect(status().isNoContent());

        MvcResult result = mockMvc.perform(get("/moderation/cases/" + casePublicId + "/log")
                        .cookie(cena.admin().cookie()))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("moderation-log", result);
    }

    @Test
    void minhasDenuncias() throws Exception {
        Cena cena = cenaComDenuncia();

        MvcResult result = mockMvc.perform(
                        get("/reports/me").cookie(cena.denunciante().cookie()))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("my-reports", result);
    }
}
