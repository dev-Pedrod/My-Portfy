package com.myportfy.architecture;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

import com.myportfy.email.application.EmailService;
import com.tngtech.archunit.core.domain.JavaClass;
import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.domain.JavaMethod;
import com.tngtech.archunit.core.domain.JavaMethodCall;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.lang.ArchCondition;
import com.tngtech.archunit.lang.ConditionEvents;
import com.tngtech.archunit.lang.SimpleConditionEvent;
import org.junit.jupiter.api.Test;
import org.springframework.web.bind.annotation.GetMapping;

/**
 * Fronteiras do monolito modular: cada bounded context
 * (identity, portfolio, content, engagement, notification, media, email, search)
 * tem api/application/domain/infrastructure, e shared é kernel fino
 * sem depender de nenhum módulo.
 */
class ModularArchitectureTest {

    private static final JavaClasses CLASSES = new ClassFileImporter()
            .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
            .importPackages("com.myportfy");

    @Test
    void domain_nao_depende_de_outras_camadas() {
        noClasses()
                .that()
                .resideInAPackage("..domain..")
                .should()
                .dependOnClassesThat()
                .resideInAnyPackage("..api..", "..application..", "..infrastructure..")
                .check(CLASSES);
    }

    @Test
    void api_nao_depende_de_infrastructure() {
        noClasses()
                .that()
                .resideInAPackage("..api..")
                .should()
                .dependOnClassesThat()
                .resideInAPackage("..infrastructure..")
                .check(CLASSES);
    }

    @Test
    void shared_nao_depende_de_modulos() {
        noClasses()
                .that()
                .resideInAPackage("com.myportfy.shared..")
                .should()
                .dependOnClassesThat()
                .resideInAnyPackage(
                        "com.myportfy.identity..",
                        "com.myportfy.portfolio..",
                        "com.myportfy.content..",
                        "com.myportfy.engagement..",
                        "com.myportfy.notification..",
                        "com.myportfy.media..",
                        "com.myportfy.email..",
                        "com.myportfy.moderation..",
                        "com.myportfy.search..",
                        "com.myportfy.account..",
                        "com.myportfy.authentication..",
                        "com.myportfy.social..",
                        "com.myportfy.privacy..",
                        "com.myportfy.platform..",
                        "com.myportfy.observability..")
                .check(CLASSES);
    }

    @Test
    void sem_service_impl() {
        noClasses().should().haveSimpleNameEndingWith("ServiceImpl").check(CLASSES);
    }

    /**
     * GET não dispara e-mail: mutação em GET é acionável por
     * navegação cross-site (SameSite=Lax) e esgota a cota diária
     * global do provedor. Envio é sempre POST com teto próprio.
     * Leitura admin (findAll/findDtoById) continua GET legítimo.
     */
    @Test
    void get_nao_chama_email_service() {
        classes()
                .should(new ArchCondition<JavaClass>("não chamar EmailService.send* a partir de método @GetMapping") {
                    @Override
                    public void check(JavaClass item, ConditionEvents events) {
                        for (JavaMethod method : item.getMethods()) {
                            if (!method.isAnnotatedWith(GetMapping.class)) {
                                continue;
                            }
                            for (JavaMethodCall call : method.getMethodCallsFromSelf()) {
                                if (EmailService.class
                                                .getName()
                                                .equals(call.getTargetOwner().getFullName())
                                        && call.getTarget().getName().startsWith("send")) {
                                    events.add(SimpleConditionEvent.violated(
                                            item, method.getFullName() + " chama EmailService em GET"));
                                }
                            }
                        }
                    }
                })
                .check(CLASSES);
    }

    @Test
    void sem_pacote_por_camada_tecnica() {
        noClasses()
                .should()
                .resideInAnyPackage(
                        "com.myportfy.controllers..",
                        "com.myportfy.services..",
                        "com.myportfy.domain..",
                        "com.myportfy.dto..",
                        "com.myportfy.repositories..",
                        "com.myportfy.mappers..",
                        "com.myportfy.config..",
                        "com.myportfy.utils..",
                        "com.myportfy.security..")
                .check(CLASSES);
    }
}
