package com.myportfy.authentication.api.contract;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.authentication.domain.ExternalIdentity;
import com.myportfy.authentication.domain.ExternalProvider;
import com.myportfy.authentication.infrastructure.ExternalIdentityRepository;
import com.myportfy.integration.IntegrationTestSupport;
import com.myportfy.shared.api.contract.ResponseContract;
import java.time.LocalDateTime;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Contratos de forma das respostas de autenticação (#927): a
 * configuração pública do desafio anti-robô e as contas conectadas.
 * Ver {@link ResponseContract}.
 */
class AuthResponseContractTest extends IntegrationTestSupport {

    @Autowired
    private ExternalIdentityRepository externalIdentityRepository;

    @Test
    void configuracaoDeAutenticacao() throws Exception {
        MvcResult result =
                mockMvc.perform(get("/auth/config")).andExpect(status().isOk()).andReturn();

        ResponseContract.assertShape("auth-config", result);
    }

    @Test
    void contasConectadas() throws Exception {
        LoginResult eu = registerConfirmAndLogin("c927social", "c927social@example.com");
        Long userId = userRepository.findByUsernameIgnoreCase("c927social").getId();
        externalIdentityRepository.saveAndFlush(new ExternalIdentity(
                userId, ExternalProvider.GITHUB, "gh-927", "c927social@example.com", true, LocalDateTime.now()));

        MvcResult result = mockMvc.perform(get("/users/me/external-identities").cookie(eu.cookie()))
                .andExpect(status().isOk())
                .andReturn();

        ResponseContract.assertShape("external-identities", result);
    }
}
