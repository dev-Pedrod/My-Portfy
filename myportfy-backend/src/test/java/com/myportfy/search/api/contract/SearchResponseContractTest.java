package com.myportfy.search.api.contract;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.content.domain.Category;
import com.myportfy.content.infrastructure.CategoryRepository;
import com.myportfy.integration.IntegrationTestSupport;
import com.myportfy.shared.api.contract.ResponseContract;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Contrato de forma da busca (#927): as três seções (usuários,
 * posts e portfólios) com item em cada uma — página vazia não
 * fixaria a forma dos itens. Ver {@link ResponseContract}.
 */
class SearchResponseContractTest extends IntegrationTestSupport {

    @Autowired
    private CategoryRepository categoryRepository;

    @Test
    void buscaComAsTresSecoes() throws Exception {
        Long categoryId =
                categoryRepository.saveAndFlush(new Category("Tecnologia")).getId();
        LoginResult buscadora = registerConfirmAndLogin("c927busca", "c927busca@example.com");
        registerConfirmAndLogin("c927react", "c927react@example.com");

        mockMvc.perform(post("/posts")
                        .cookie(buscadora.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Guia de React\",\"content\":\"Hooks na pratica\",\"categoriesId\":["
                                + categoryId + "]}"))
                .andExpect(status().isCreated());
        mockMvc.perform(put("/templates/me")
                        .cookie(buscadora.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"displayName\":\"Buscadora Dev\",\"headline\":\"Especialista React\","
                                + "\"bio\":\"Crio interfaces\",\"photoUrl\":\"https://example.com/foto.png\","
                                + "\"sections\":[{\"type\":\"PROJECTS\",\"title\":\"Projetos\",\"visible\":true,"
                                + "\"items\":[{\"title\":\"Dashboard React\"}]}]}"))
                .andExpect(status().isOk());

        MvcResult result = mockMvc.perform(get("/search").param("q", "react").cookie(buscadora.cookie()))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("search", result);
    }
}
