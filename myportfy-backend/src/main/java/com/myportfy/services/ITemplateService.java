package com.myportfy.services;

import com.myportfy.domain.Template;
import com.myportfy.dto.template.NavbarDto;
import com.myportfy.dto.template.PortfolioDto;

/** Portfólio do usuário. Só operações reais (ISP). */
public interface ITemplateService {
    Template findById(Long id);
    boolean create(Template object);
    void saveNavbar(NavbarDto navbar);

    /** Portfólio do usuário logado; cria o padrão editável se ainda não existir. */
    PortfolioDto getOrCreateMine();

    /** Salva o conteúdo completo do portfólio do usuário logado (só o dono). */
    PortfolioDto saveMine(PortfolioDto portfolio);

    /** Portfólio público por username; 404 se o usuário/portfólio não existir. */
    PortfolioDto getByUsername(String username);
}
