package com.myportfy.portfolio.application;

import com.myportfy.account.domain.User;
import com.myportfy.portfolio.domain.PortfolioItem;
import com.myportfy.portfolio.domain.PortfolioSection;
import com.myportfy.portfolio.domain.SectionType;
import com.myportfy.portfolio.domain.Template;
import java.util.ArrayList;
import java.util.List;

/** Conteúdo padrão de um portfólio recém-criado. */
final class PortfolioDefaults {

    private PortfolioDefaults() {}

    static void applyDefaults(Template template, User owner) {
        String name = owner.getFullName() != null && !owner.getFullName().isBlank()
                ? owner.getFullName()
                : owner.getUsername();
        String firstName = name != null ? name.split(" ")[0] : "você";

        template.setDisplayName(name);
        template.setHeadline("Olá, eu sou " + firstName + " — crio experiências digitais para a sua marca.");
        template.setBio("Profissional apaixonado por produtos de ponta a ponta: "
                + "sistemas sociais e técnicos sustentáveis e escaláveis, que geram impacto de verdade.");
        template.setPhotoUrl(owner.getProfilePictureURL());
        template.setAccentColor("#5CEBAE");
        template.setHeadingFont("Montserrat");
        template.setBodyFont("Open Sans");

        List<PortfolioSection> sections = new ArrayList<>();
        sections.add(section(template, SectionType.HERO, "Início", "Bem-vindo ao meu portfólio.", 0, List.of()));
        sections.add(section(
                template,
                SectionType.ABOUT,
                "Sobre mim",
                "Trabalho na interseção entre design e tecnologia, transformando "
                        + "ideias em experiências digitais claras, acessíveis e bonitas — "
                        + "do primeiro rascunho à entrega final.",
                1,
                List.of()));
        sections.add(section(
                template,
                SectionType.PROJECTS,
                "Projetos em destaque",
                null,
                2,
                List.of(
                        item("Portfólio interativo", null, "Site pessoal com animações suaves e foco em conversão.", 0),
                        item("Dashboard de dados", null, "Visualização clara de métricas para equipes de produto.", 1),
                        item("Design system", null, "Componentes acessíveis e consistentes para toda a marca.", 2))));
        sections.add(section(
                template,
                SectionType.SKILLS,
                "Habilidades",
                null,
                3,
                List.of(
                        item("React", null, null, 0),
                        item("TypeScript", null, null, 1),
                        item("UI Design", null, null, 2),
                        item("Acessibilidade", null, null, 3),
                        item("Design System", null, null, 4),
                        item("Prototipação", null, null, 5))));
        sections.add(section(
                template,
                SectionType.EXPERIENCE,
                "Experiência",
                null,
                4,
                List.of(
                        item(
                                "Desenvolvedor(a) front-end",
                                "2023 — hoje",
                                "Construção de interfaces web com React e TypeScript.",
                                0),
                        item(
                                "Designer de produto",
                                "2021 — 2023",
                                "Pesquisa, prototipação e testes de usabilidade.",
                                1))));
        sections.add(section(
                template,
                SectionType.CONTACT,
                "Vamos trabalhar juntos?",
                "Tem um projeto em mente ou quer trocar uma ideia sobre design e " + "tecnologia? Me chama!",
                5,
                List.of()));

        template.getSections().clear();
        template.getSections().addAll(sections);
    }

    static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    static PortfolioSection section(
            Template template, SectionType type, String title, String text, int sortOrder, List<PortfolioItem> items) {
        PortfolioSection section = new PortfolioSection(type, title, text, true, sortOrder);
        section.setTemplate(template);
        section.getItems().addAll(items);
        return section;
    }

    static PortfolioItem item(String title, String subtitle, String description, int sortOrder) {
        return new PortfolioItem(title, subtitle, description, null, null, sortOrder, null, null, null);
    }

    /**
     * Item para o DTO. Na seção POSTS, título/trecho/imagem/contadores
     * vêm do post atual; post apagado some da seção sem quebrar o
     * portfólio (retorna null e é filtrado).
     */
}
