package com.myportfy.search.infrastructure;

import com.myportfy.account.domain.Gender;
import com.myportfy.account.domain.User;
import com.myportfy.content.domain.Post;
import com.myportfy.content.infrastructure.FeedPostProjectionAdapter;
import com.myportfy.portfolio.domain.Template;
import com.myportfy.search.api.request.SearchFilters;
import com.myportfy.search.api.response.SearchPage;
import jakarta.persistence.Converter;
import jakarta.persistence.Embeddable;
import jakarta.persistence.Entity;
import jakarta.persistence.EntityManager;
import java.io.File;
import java.lang.reflect.Field;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.hibernate.SessionFactory;
import org.hibernate.boot.MetadataSources;
import org.hibernate.boot.registry.StandardServiceRegistry;
import org.hibernate.boot.registry.StandardServiceRegistryBuilder;

/**
 * Processo filho do {@link SearchParseCacheMemoryTest} (#1106): sobe
 * uma SessionFactory nova (cache de planos frio) sobre H2, semeia um
 * autor com post e portfólio, roda o aquecimento de produção
 * ({@link SearchQueryWarmUp}) e dispara as primeiras buscas de
 * postagens e portfólios em rajada concorrente, com o heap pequeno
 * das flags do teste. Sucesso: imprime {@code BUSCA_OK} e sai com
 * código 0; {@link OutOfMemoryError}: imprime {@code BUSCA_OOM} e
 * sai 42. Não é um teste: é o programa que o teste executa na JVM
 * filha.
 */
public final class SearchParseCacheMemoryProbe {

    private static final String TERM = "aquecer";
    private static final int THREADS = 8;
    private static final int ITERATIONS = 15;

    private SearchParseCacheMemoryProbe() {}

    public static void main(String[] args) {
        try {
            run();
            System.out.println("BUSCA_OK threads=" + THREADS + " iteracoes=" + ITERATIONS);
        } catch (Throwable failure) {
            if (causedByOutOfMemory(failure)) {
                System.out.println("BUSCA_OOM: " + failure);
                System.exit(42);
            }
            failure.printStackTrace();
            System.exit(1);
        }
    }

    private static void run() throws Exception {
        try (SessionFactory factory = newSessionFactory()) {
            seed(factory);
            warmUp(factory);
            burst(factory);
        }
    }

    private static SessionFactory newSessionFactory() throws Exception {
        StandardServiceRegistry registry = new StandardServiceRegistryBuilder()
                .applySetting("hibernate.connection.url", "jdbc:h2:mem:sonda1106;DB_CLOSE_DELAY=-1;MODE=PostgreSQL")
                .applySetting("hibernate.connection.username", "sa")
                .applySetting("hibernate.connection.password", "")
                .applySetting("hibernate.hbm2ddl.auto", "create-drop")
                .applySetting("hibernate.show_sql", "false")
                // Mesmo naming do Spring Boot: sem ele o schema nasce
                // camelCase e o @SQLRestriction ("disabled_at") quebra.
                .applySetting(
                        "hibernate.physical_naming_strategy",
                        "org.hibernate.boot.model.naming.CamelCaseToUnderscoresNamingStrategy")
                // Idem o naming implícito do Spring Boot: é ele que
                // nomeia a tabela de junção de categorias como
                // _post_categories (o nome do Flyway), que a
                // projeção nativa do feed referencia desde que a
                // busca a reutiliza (#1141). Com o padrão do
                // Hibernate a tabela nasce com outro nome e a
                // projeção não a encontra.
                .applySetting(
                        "hibernate.implicit_naming_strategy",
                        "org.springframework.boot.orm.jpa.hibernate.SpringImplicitNamingStrategy")
                .build();
        MetadataSources sources = new MetadataSources(registry);
        for (Class<?> modelClass : persistentModel()) {
            sources.addAnnotatedClass(modelClass);
        }
        return sources.buildMetadata().buildSessionFactory();
    }

    /**
     * Modelo persistente inteiro, descoberto varrendo o diretório de
     * classes da aplicação: entidades, embeddables e conversores.
     * Classe que não carrega nesta JVM mínima é ignorada — se for
     * parte do modelo, a subida da SessionFactory acusa a falta.
     */
    private static List<Class<?>> persistentModel() throws Exception {
        URI classesDir = SearchRepository.class
                .getProtectionDomain()
                .getCodeSource()
                .getLocation()
                .toURI();
        Path classesRoot = Path.of(classesDir);
        Path root = classesRoot.resolve("com/myportfy");
        List<Class<?>> model = new ArrayList<>();
        try (var paths = Files.walk(root)) {
            for (Path path : paths.filter(p -> p.toString().endsWith(".class")).toList()) {
                String className = classesRoot
                        .relativize(path)
                        .toString()
                        .replace(File.separatorChar, '.')
                        .replaceAll("\\.class$", "");
                Class<?> candidate;
                try {
                    candidate = Class.forName(className, false, SearchParseCacheMemoryProbe.class.getClassLoader());
                } catch (Throwable notLoadable) {
                    continue;
                }
                if (candidate.isAnnotationPresent(Entity.class)
                        || candidate.isAnnotationPresent(Embeddable.class)
                        || candidate.isAnnotationPresent(Converter.class)) {
                    model.add(candidate);
                }
            }
        }
        return model;
    }

    private static void seed(SessionFactory factory) {
        EntityManager em = factory.createEntityManager();
        try {
            em.getTransaction().begin();
            User author = new User();
            author.setUsername("autorbusca");
            author.setEmail("autorbusca@example.com");
            author.setFullName("Autor da Busca");
            author.setPassword("encoded-password");
            author.setGender(Gender.FEMALE);
            author.setIsEmailEnabled(true);
            em.persist(author);

            Post post = new Post();
            post.setTitle("Aquecer a busca fria");
            post.setContent("Conteudo para aquecer o cache de planos");
            post.setAuthor(author);
            em.persist(post);

            Template template = new Template();
            template.setOwner(author);
            template.setDisplayName("Aquecer o portfolio");
            em.persist(template);
            em.getTransaction().commit();
        } finally {
            em.close();
        }
    }

    /** O aquecimento de produção, sobre um repositório ligado a esta SessionFactory. */
    private static void warmUp(SessionFactory factory) throws Exception {
        EntityManager em = factory.createEntityManager();
        try {
            em.getTransaction().begin();
            new SearchQueryWarmUp(repositoryWith(em)).warmUp();
            em.getTransaction().commit();
        } finally {
            em.close();
        }
    }

    private static void burst(SessionFactory factory) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(THREADS);
        CyclicBarrier start = new CyclicBarrier(THREADS);
        List<Future<?>> futures = new ArrayList<>();
        for (int t = 0; t < THREADS; t++) {
            futures.add(pool.submit(() -> {
                searchRepeatedly(factory, start);
                return null;
            }));
        }
        pool.shutdown();
        for (Future<?> future : futures) {
            future.get(120, TimeUnit.SECONDS);
        }
    }

    private static void searchRepeatedly(SessionFactory factory, CyclicBarrier start) throws Exception {
        EntityManager em = factory.createEntityManager();
        try {
            SearchRepository repository = repositoryWith(em);
            start.await();
            em.getTransaction().begin();
            for (int i = 0; i < ITERATIONS; i++) {
                SearchPage<?> posts = repository.searchPosts(TERM, 0, 10, -1L, SearchFilters.defaults());
                if (posts.content().size() != 1) {
                    throw new AssertionError(
                            "searchPosts devolveu " + posts.content().size() + " posts");
                }
                SearchPage<?> portfolios = repository.searchPortfolios(TERM, 0, 10, -1L, SearchFilters.defaults());
                if (portfolios.content().size() != 1) {
                    throw new AssertionError(
                            "searchPortfolios devolveu " + portfolios.content().size() + " portfolios");
                }
            }
            em.getTransaction().commit();
        } finally {
            em.close();
        }
    }

    /**
     * Repositório real, com o EntityManager da thread no lugar do
     * proxy compartilhado — inclusive no adaptador da projeção do
     * feed (#1141), para a rajada exercitar o caminho inteiro da
     * busca de postagens, como em produção.
     */
    private static SearchRepository repositoryWith(EntityManager em) throws Exception {
        FeedPostProjectionAdapter projection = new FeedPostProjectionAdapter();
        Field projectionEm = FeedPostProjectionAdapter.class.getDeclaredField("em");
        projectionEm.setAccessible(true);
        projectionEm.set(projection, em);
        SearchRepository repository = new SearchRepository(projection);
        Field field = SearchRepository.class.getDeclaredField("em");
        field.setAccessible(true);
        field.set(repository, em);
        return repository;
    }

    private static boolean causedByOutOfMemory(Throwable failure) {
        for (Throwable current = failure; current != null; current = current.getCause()) {
            if (current instanceof OutOfMemoryError) {
                return true;
            }
        }
        return false;
    }
}
