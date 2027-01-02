package com.myportfy.portfolio.application;

import static java.time.LocalDateTime.now;

import com.myportfy.account.domain.User;
import com.myportfy.account.infrastructure.UserRepository;
import com.myportfy.portfolio.domain.Template;
import com.myportfy.portfolio.infrastructure.TemplateRepository;
import lombok.extern.slf4j.Slf4j;
import org.hibernate.Hibernate;
import org.springframework.stereotype.Component;

/** Criação do template padrão e leitura com itens inicializados. */
@Component
@Slf4j
class PortfolioTemplates {

    private final TemplateRepository templateRepository;
    private final UserRepository userRepository;

    PortfolioTemplates(TemplateRepository templateRepository, UserRepository userRepository) {
        this.templateRepository = templateRepository;
        this.userRepository = userRepository;
    }

    /**
     * Template pronto para montar o DTO: seções já vêm no JOIN FETCH de
     * {@code findByOwnerId} e os itens de todas as seções são
     * inicializados numa query em lote, então o custo de leitura é fixo
     * e não cresce com o número de seções (vale para o portfólio
     * público e para o editor, que compartilham este caminho).
     * Template recém-criado/completado com o padrão já tem os itens em
     * memória e não paga a query extra.
     */
    Template loadForRead(User owner) {
        Template template = getOrCreateTemplate(owner);
        boolean itemsPending =
                template.getSections().stream().anyMatch(section -> !Hibernate.isInitialized(section.getItems()));
        if (itemsPending) {
            templateRepository.findSectionsWithItemsByTemplateId(template.getId());
        }
        return template;
    }

    Template getOrCreateTemplate(User owner) {
        // Serializa a criacao do padrao por dono: duas leituras simultaneas
        // nao disputam o unique de owner_id.
        userRepository.findByIdForUpdate(owner.getId());
        return templateRepository
                .findByOwnerId(owner.getId())
                .map(template -> {
                    // Template antigo (só navbar, sem conteúdo): completa com o
                    // padrão. Seções vazias com displayName são escolha do
                    // usuário e nunca devem sobrescrever conteúdo/tema salvos.
                    if (template.getDisplayName() == null) {
                        PortfolioDefaults.applyDefaults(template, owner);
                        template.setUpdatedAt(now());
                        return templateRepository.save(template);
                    }
                    return template;
                })
                .orElseGet(() -> {
                    Template template = new Template();
                    template.setOwner(owner);
                    PortfolioDefaults.applyDefaults(template, owner);
                    log.info("Creating default portfolio for user {}", owner.getUsername());
                    return templateRepository.save(template);
                });
    }
}
