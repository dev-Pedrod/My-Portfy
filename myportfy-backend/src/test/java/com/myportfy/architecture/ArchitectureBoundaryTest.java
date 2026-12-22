package com.myportfy.architecture;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static org.assertj.core.api.Assertions.assertThat;

import com.tngtech.archunit.core.domain.Dependency;
import com.tngtech.archunit.core.domain.JavaClass;
import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import java.util.Set;
import java.util.TreeSet;
import org.junit.jupiter.api.Test;

/**
 * Fronteiras de módulo e camadas (skill architecture-standards).
 *
 * <p>Regras que já valem reprovam direto. Violações históricas ficam
 * em quarentena explícita abaixo: ciclo ou import de infrastructure
 * alheia fora da lista reprova o CI, e a lista só pode encolher —
 * quando uma violação some, o teste exige removê-la da quarentena.
 */
class ArchitectureBoundaryTest {

    private static final JavaClasses CLASSES = new ClassFileImporter()
            .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
            .importPackages("com.myportfy");

    /**
     * Pares de módulos que hoje dependem um do outro. A divisão de
     * identity em account/authentication/social (#358) revelou os
     * ciclos que a gaveta única escondia; daqui em diante só encolhe.
     */
    private static final Set<String> KNOWN_MODULE_CYCLES = Set.of(
            "account|authentication",
            "account|content",
            "authentication|email",
            "content|engagement",
            "content|social",
            "engagement|notification",
            "engagement|social");

    /**
     * Imports diretos de {@code infrastructure} de outro módulo
     * (shared/platform são transversais e ficam fora). Só encolhe:
     * o caminho é API pública, ID, projeção ou evento.
     */
    private static final Set<String> KNOWN_CROSS_INFRASTRUCTURE = Set.of(
            "account.application.UserService -> content.infrastructure.PostRepository",
            "authentication.application.TokenVersionRegistry -> account.infrastructure.UserRepository",
            "content.application.PostService -> engagement.infrastructure.PostReactionRepository",
            "content.infrastructure.FavoriteRepository -> social.infrastructure.BlockMuteSql",
            "content.infrastructure.FeedQueryRepository -> social.infrastructure.BlockMuteSql",
            "content.infrastructure.PostProjection -> social.infrastructure.BlockMuteSql",
            "engagement.application.PostCommentService -> content.infrastructure.PostRepository",
            "engagement.application.CommentImageUpload -> content.infrastructure.PostRepository",
            "engagement.application.CommentQueries -> content.infrastructure.PostRepository",
            "engagement.application.CommentReactions -> content.infrastructure.PostRepository",
            "engagement.infrastructure.CommentRowMapping -> content.infrastructure.FeedQueryRepository",
            "engagement.application.PostReactionService -> content.infrastructure.PostRepository",
            "engagement.infrastructure.EngagementQueryRepository -> content.infrastructure.FeedQueryRepository",
            "engagement.infrastructure.EngagementQueryRepository -> social.infrastructure.BlockMuteSql",
            "moderation.application.ModerationNotifier -> account.infrastructure.UserRepository",
            "moderation.application.ModerationNotifier -> content.infrastructure.PostRepository",
            "moderation.application.ModerationNotifier -> engagement.infrastructure.PostCommentRepository",
            "moderation.application.ModerationNotifier -> notification.infrastructure.NotificationRepository",
            "notification.application.NotificationListener -> account.infrastructure.UserRepository",
            "notification.application.NotificationListener -> content.infrastructure.PostRepository",
            "notification.application.NotificationListener -> engagement.infrastructure.PostCommentRepository",
            "notification.application.NotificationListener -> social.infrastructure.BlockMuteRepository",
            "notification.infrastructure.NotificationQueryRepository -> content.infrastructure.FeedQueryRepository",
            "notification.infrastructure.NotificationQueryRepository -> engagement.infrastructure.EngagementQueryRepository",
            "notification.infrastructure.NotificationQueryRepository -> social.infrastructure.BlockMuteSql",
            "portfolio.application.TemplateService -> account.infrastructure.UserRepository",
            "portfolio.application.PortfolioContentApplier -> content.infrastructure.PostRepository",
            "portfolio.application.PortfolioTemplateMapper -> content.infrastructure.PostRepository",
            "portfolio.application.PortfolioTemplates -> account.infrastructure.UserRepository",
            "portfolio.application.TemplateService -> content.infrastructure.PostRepository",
            "portfolio.application.TemplateService -> social.infrastructure.FollowRepository",
            "portfolio.infrastructure.PortfolioQueryRepository -> social.infrastructure.BlockMuteSql",
            "search.infrastructure.SearchRepository -> social.infrastructure.BlockMuteSql",
            "social.infrastructure.BlockMuteRepository -> engagement.infrastructure.EngagementQueryRepository",
            "social.infrastructure.FollowRepository -> engagement.infrastructure.EngagementQueryRepository",
            "social.infrastructure.UserProfileRepository -> content.infrastructure.FeedQueryRepository");

    @Test
    void sem_ciclo_novo_entre_modulos() {
        Set<String> edges = new TreeSet<>();
        for (JavaClass origin : CLASSES) {
            String from = moduleOf(origin);
            if (from == null) {
                continue;
            }
            for (Dependency dependency : origin.getDirectDependenciesFromSelf()) {
                JavaClass target = dependency.getTargetClass();
                // Ouvir evento de domínio é fronteira aprovada, não
                // chamada: não fecha ciclo entre módulos.
                boolean domainEvent = target.getPackageName().contains(".domain")
                        && target.getSimpleName().endsWith("Event");
                String to = moduleOf(target);
                if (to != null && !to.equals(from) && !domainEvent) {
                    edges.add(from + "->" + to);
                }
            }
        }

        Set<String> cycles = new TreeSet<>();
        for (String edge : edges) {
            String[] parts = edge.split("->");
            if (edges.contains(parts[1] + "->" + parts[0])) {
                cycles.add(parts[0].compareTo(parts[1]) < 0 ? parts[0] + "|" + parts[1] : parts[1] + "|" + parts[0]);
            }
        }

        assertThat(cycles)
                .as("ciclos entre módulos (quarentena KNOWN_MODULE_CYCLES só encolhe)")
                .isEqualTo(KNOWN_MODULE_CYCLES);
    }

    @Test
    void modulo_so_importa_api_publica_de_outro() {
        Set<String> crossInfrastructure = new TreeSet<>();
        for (JavaClass origin : CLASSES) {
            String from = moduleOf(origin);
            if (from == null) {
                continue;
            }
            for (Dependency dependency : origin.getDirectDependenciesFromSelf()) {
                JavaClass target = dependency.getTargetClass();
                String to = moduleOf(target);
                if (to == null || to.equals(from) || to.equals("shared") || to.equals("platform")) {
                    continue;
                }
                if (target.getPackageName().contains(".infrastructure")) {
                    crossInfrastructure.add(shortName(origin) + " -> " + shortName(target));
                }
            }
        }

        assertThat(crossInfrastructure)
                .as("imports de infrastructure alheia (quarentena só encolhe)")
                .isEqualTo(KNOWN_CROSS_INFRASTRUCTURE);
    }

    @Test
    void domain_sem_spring() {
        // Exceção histórica quarentenada: HttpStatus nas exceções de
        // shared/domain (kernel). Domain de capacidade não usa Spring.
        noClasses()
                .that()
                .resideInAPackage("..domain..")
                .and()
                .resideOutsideOfPackage("com.myportfy.shared.domain..")
                .should()
                .dependOnClassesThat()
                .resideInAPackage("org.springframework..")
                .check(CLASSES);
    }

    @Test
    void api_sem_repository() {
        noClasses()
                .that()
                .resideInAPackage("..api..")
                .should()
                .dependOnClassesThat()
                .haveSimpleNameEndingWith("Repository")
                .check(CLASSES);
    }

    @Test
    void platform_nao_depende_de_capacidade() {
        // Transversal: não importa capacidade. Única exceção é ouvir
        // evento de domínio (fronteira por evento) para métrica.
        Set<String> violations = new TreeSet<>();
        for (JavaClass origin : CLASSES) {
            if (!"platform".equals(moduleOf(origin))) {
                continue;
            }
            for (Dependency dependency : origin.getDirectDependenciesFromSelf()) {
                JavaClass target = dependency.getTargetClass();
                String to = moduleOf(target);
                if (to == null || to.equals("platform") || to.equals("shared")) {
                    continue;
                }
                boolean domainEvent = target.getPackageName().contains(".domain")
                        && target.getSimpleName().endsWith("Event");
                if (!domainEvent) {
                    violations.add(shortName(origin) + " -> " + shortName(target));
                }
            }
        }

        assertThat(violations).as("platform importando capacidade").isEmpty();
    }

    private static String moduleOf(JavaClass javaClass) {
        String packageName = javaClass.getPackageName();
        if (!packageName.startsWith("com.myportfy.")) {
            return null;
        }
        String rest = packageName.substring("com.myportfy.".length());
        int dot = rest.indexOf('.');
        return dot < 0 ? null : rest.substring(0, dot);
    }

    private static String shortName(JavaClass javaClass) {
        String name = javaClass.getFullName().substring("com.myportfy.".length());
        int nested = name.indexOf('$');
        return nested < 0 ? name : name.substring(0, nested);
    }
}
