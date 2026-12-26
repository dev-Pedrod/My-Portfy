package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.myportfy.account.domain.User;
import com.myportfy.portfolio.domain.PortfolioItem;
import com.myportfy.portfolio.domain.PortfolioSection;
import com.myportfy.portfolio.domain.SectionType;
import com.myportfy.portfolio.domain.Template;
import com.myportfy.portfolio.infrastructure.TemplateRepository;
import com.myportfy.social.domain.UserBlock;
import com.myportfy.social.domain.UserMute;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/**
 * Equivalência da busca de portfólios (#838): fixa o comportamento
 * observável da consulta — mesmos resultados, mesma ordenação e
 * mesma paginação — para a reescrita com pré-filtro de ids pelos
 * índices trigram provar que nada mudou para quem busca. A bateria
 * cobre cada dimensão de correspondência (dono, nome de exibição,
 * headline, bio, seção visível e itens dela), o que não pode vazar
 * (seção invisível e seus itens, bloqueado/silenciado) e a semântica
 * atual de caixa e acento (caixa não importa; acento, sim).
 */
class SearchPortfoliosEquivalenceIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private TemplateRepository templateRepository;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private LoginResult viewer;

    private record PortfolioSearchResult(List<String> usernames, boolean hasNext) {}

    @BeforeEach
    void setUp() throws Exception {
        viewer = registerConfirmAndLogin("buscador", "buscador@example.com");

        portfolio("zebra", "Zebra Works", "Designer de produtos", "Crio coisas");
        portfolio("zebrania", "Estudio Um", "headline", "bio");
        portfolio("carlosdev", "Zebra Studio", "headline", "bio");
        portfolio("beatriz", "Minha Zebra Arte", "headline", "bio");
        portfolio("daniel", "Daniel Prado", "Especialista em Xilogravura", "bio");
        portfolio("elisa", "Elisa Melo", "headline", "Trabalho com Aquarela viva");
        portfolio("fabio", "Fabio Reis", "headline", "bio", section("Fotografia Urbana", "ruas e predios", true));
        portfolio("gabi", "Gabi Nunes", "headline", "bio", section("Sobre mim", "Amo Cerâmica artesanal", true));
        portfolio(
                "heitor",
                "Heitor Paz",
                "headline",
                "bio",
                section(
                        "Trabalhos",
                        "lista de pecas",
                        true,
                        new PortfolioItem(
                                "Marchetaria Fina", "Oficina de Bordado", "Peças em Couro curtido", null, null, 0)));
        portfolio(
                "irene",
                "Irene Sa",
                "headline",
                "bio",
                section(
                        "Segredo Invisível",
                        "texto oculto",
                        false,
                        new PortfolioItem("Tesouro Escondido", "sub", "desc", null, null, 0)));
        portfolio("julia", "Julia Prado", "headline", "bio", section("Jardinagem Vertical", "plantas", null));
        portfolio("larissa", "Larissa Sem Secoes", "headline", "bio");
        portfolio("mario", "Mario Marceneiro", "headline", "bio");
        portfolio("nicolas", "Nicolas Marceneiro", "headline", "bio");
        portfolio("otavio", "Otavio Marceneiro", "headline", "bio");
        portfolio("paulo", "Paulo Marceneiro", "headline", "bio");
    }

    private void portfolio(
            String username, String displayName, String headline, String bio, PortfolioSection... sections)
            throws Exception {
        registerUser(username, username + "@example.com");
        confirmAccount(username);
        User owner = userRepository.findByUsernameIgnoreCase(username);
        Template template = templateRepository.findByOwnerId(owner.getId()).orElseGet(Template::new);
        template.setOwner(owner);
        template.setDisplayName(displayName);
        template.setHeadline(headline);
        template.setBio(bio);
        template.getSections().clear();
        for (PortfolioSection section : sections) {
            section.setTemplate(template);
            template.getSections().add(section);
        }
        templateRepository.saveAndFlush(template);
        entityManager.flush();
        entityManager.clear();
    }

    private PortfolioSection section(String title, String text, Boolean visible, PortfolioItem... items) {
        PortfolioSection section = new PortfolioSection(SectionType.CUSTOM, title, text, visible, 0);
        section.setItems(new ArrayList<>(List.of(items)));
        return section;
    }

    private PortfolioSearchResult searchPortfolios(String term, int page, int size) throws Exception {
        String json = mockMvc.perform(get("/search")
                        .param("q", term)
                        .param("type", "portfolios")
                        .param("page", String.valueOf(page))
                        .param("size", String.valueOf(size))
                        .cookie(viewer.cookie()))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();
        JsonNode portfolios = objectMapper.readTree(json).get("portfolios");
        List<String> usernames = new ArrayList<>();
        portfolios
                .get("content")
                .forEach(row -> usernames.add(row.get("username").asText()));
        return new PortfolioSearchResult(usernames, portfolios.get("hasNext").asBoolean());
    }

    @Test
    void rankingExatoPrefixoEParcialComDesempatePorUsername() throws Exception {
        PortfolioSearchResult result = searchPortfolios("zebra", 0, 10);

        assertThat(result.usernames()).containsExactly("zebra", "zebrania", "carlosdev", "beatriz");
        assertThat(result.hasNext()).isFalse();
    }

    @Test
    void caixaDoTermoNaoImporta() throws Exception {
        assertThat(searchPortfolios("ZEBRA", 0, 10).usernames())
                .containsExactly("zebra", "zebrania", "carlosdev", "beatriz");
    }

    @Test
    void paginacaoPercorreNaMesmaOrdemSemRepetir() throws Exception {
        PortfolioSearchResult first = searchPortfolios("zebra", 0, 2);
        PortfolioSearchResult second = searchPortfolios("zebra", 1, 2);
        PortfolioSearchResult third = searchPortfolios("zebra", 2, 2);

        assertThat(first.usernames()).containsExactly("zebra", "zebrania");
        assertThat(first.hasNext()).isTrue();
        assertThat(second.usernames()).containsExactly("carlosdev", "beatriz");
        assertThat(second.hasNext()).isFalse();
        assertThat(third.usernames()).isEmpty();
    }

    @Test
    void casaPorHeadlineBioESecaoVisivel() throws Exception {
        assertThat(searchPortfolios("xilogravura", 0, 10).usernames()).containsExactly("daniel");
        assertThat(searchPortfolios("aquarela", 0, 10).usernames()).containsExactly("elisa");
        assertThat(searchPortfolios("fotografia", 0, 10).usernames()).containsExactly("fabio");
        // Secao sem flag de visibilidade (null) conta como visivel.
        assertThat(searchPortfolios("jardinagem", 0, 10).usernames()).containsExactly("julia");
    }

    @Test
    void casaPorTituloSubtituloEDescricaoDeItemDeSecaoVisivel() throws Exception {
        assertThat(searchPortfolios("marchetaria", 0, 10).usernames()).containsExactly("heitor");
        assertThat(searchPortfolios("bordado", 0, 10).usernames()).containsExactly("heitor");
        assertThat(searchPortfolios("couro", 0, 10).usernames()).containsExactly("heitor");
    }

    @Test
    void secaoInvisivelESeusItensNaoVazam() throws Exception {
        assertThat(searchPortfolios("segredo", 0, 10).usernames()).isEmpty();
        assertThat(searchPortfolios("invisível", 0, 10).usernames()).isEmpty();
        assertThat(searchPortfolios("tesouro", 0, 10).usernames()).isEmpty();
    }

    @Test
    void acentoDoTermoPrecisaSerDigitado() throws Exception {
        assertThat(searchPortfolios("cerâmica", 0, 10).usernames()).containsExactly("gabi");
        assertThat(searchPortfolios("CERÂMICA", 0, 10).usernames()).containsExactly("gabi");
        assertThat(searchPortfolios("ceramica", 0, 10).usernames()).isEmpty();
    }

    @Test
    void termoSemCorrespondenciaRetornaVazio() throws Exception {
        PortfolioSearchResult result = searchPortfolios("xptoinexistente", 0, 10);

        assertThat(result.usernames()).isEmpty();
        assertThat(result.hasNext()).isFalse();
    }

    @Test
    void portfolioSemSecoesSoCasaPelosCamposDoTemplate() throws Exception {
        assertThat(searchPortfolios("larissa", 0, 10).usernames()).containsExactly("larissa");
        // O termo de secao alheia nao arrasta quem nao tem secao.
        assertThat(searchPortfolios("fotografia", 0, 10).usernames()).doesNotContain("larissa");
    }

    @Test
    void bloqueadoESilenciadoSomemDaBuscaDePortfolios() throws Exception {
        long viewerId = userRepository.findByUsernameIgnoreCase("buscador").getId();
        block(viewerId, userId("mario"));
        block(userId("nicolas"), viewerId);
        mute(viewerId, userId("otavio"));

        assertThat(searchPortfolios("marceneiro", 0, 10).usernames()).containsExactly("paulo");
    }

    private long userId(String username) {
        return userRepository.findByUsernameIgnoreCase(username).getId();
    }

    private void block(long blockerId, long blockedId) {
        UserBlock block = new UserBlock();
        block.setBlockerId(blockerId);
        block.setBlockedId(blockedId);
        block.setCreatedAt(Instant.now());
        entityManager.persist(block);
        entityManager.flush();
    }

    private void mute(long muterId, long mutedId) {
        UserMute mute = new UserMute();
        mute.setMuterId(muterId);
        mute.setMutedId(mutedId);
        mute.setCreatedAt(Instant.now());
        entityManager.persist(mute);
        entityManager.flush();
    }
}
