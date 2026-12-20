package com.myportfy.portfolio.infrastructure;

import com.myportfy.portfolio.domain.PortfolioSection;
import com.myportfy.portfolio.domain.Template;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface TemplateRepository extends JpaRepository<Template, Long> {

    // JOIN FETCH das seções para montar o DTO sem N+1. Os itens vêm na
    // query em lote abaixo: fetch join das duas coleções List ao mesmo
    // tempo estouraria MultipleBagFetchException no Hibernate.
    @Query("SELECT DISTINCT t FROM _template t LEFT JOIN FETCH t.sections WHERE t.owner.id = :ownerId")
    Optional<Template> findByOwnerId(Long ownerId);

    /**
     * Inicializa os itens de todas as seções do template numa query só.
     * As seções retornadas são as mesmas instâncias gerenciadas de
     * {@code template.getSections()}, então o efeito é popular as
     * coleções {@code items} sem uma query por seção.
     */
    @Query("SELECT DISTINCT s FROM _portfolio_section s LEFT JOIN FETCH s.items " +
            "WHERE s.template.id = :templateId")
    List<PortfolioSection> findSectionsWithItemsByTemplateId(Long templateId);

    @Query("SELECT DISTINCT t FROM _template t LEFT JOIN FETCH t.sections " +
            "WHERE LOWER(t.owner.username) = LOWER(:username)")
    Optional<Template> findByOwnerUsername(String username);
}
