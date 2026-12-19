package com.myportfy.architecture;

import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import org.junit.jupiter.api.Test;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

/**
 * Fronteiras do monolito modular: cada bounded context
 * (identity, portfolio, content, engagement, notification, media, search)
 * tem api/application/domain/infrastructure, e shared é kernel fino
 * sem depender de nenhum módulo.
 */
class ModularArchitectureTest {

    private static final JavaClasses CLASSES = new ClassFileImporter()
            .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
            .importPackages("com.myportfy");

    @Test
    void domain_nao_depende_de_outras_camadas() {
        noClasses().that().resideInAPackage("..domain..")
                .should().dependOnClassesThat()
                .resideInAnyPackage("..api..", "..application..", "..infrastructure..")
                .check(CLASSES);
    }

    @Test
    void api_nao_depende_de_infrastructure() {
        noClasses().that().resideInAPackage("..api..")
                .should().dependOnClassesThat()
                .resideInAPackage("..infrastructure..")
                .check(CLASSES);
    }

    @Test
    void shared_nao_depende_de_modulos() {
        noClasses().that().resideInAPackage("com.myportfy.shared..")
                .should().dependOnClassesThat()
                .resideInAnyPackage("com.myportfy.identity..", "com.myportfy.portfolio..",
                        "com.myportfy.content..", "com.myportfy.engagement..",
                        "com.myportfy.notification..", "com.myportfy.media..",
                        "com.myportfy.search..")
                .check(CLASSES);
    }

    @Test
    void sem_service_impl() {
        noClasses().should().haveSimpleNameEndingWith("ServiceImpl").check(CLASSES);
    }

    @Test
    void sem_pacote_por_camada_tecnica() {
        noClasses().should().resideInAnyPackage("com.myportfy.controllers..",
                        "com.myportfy.services..", "com.myportfy.domain..",
                        "com.myportfy.dto..", "com.myportfy.repositories..",
                        "com.myportfy.mappers..", "com.myportfy.config..",
                        "com.myportfy.utils..", "com.myportfy.security..")
                .check(CLASSES);
    }
}
