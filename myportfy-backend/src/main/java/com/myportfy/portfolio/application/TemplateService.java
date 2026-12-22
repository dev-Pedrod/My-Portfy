package com.myportfy.portfolio.application;

import static java.time.LocalDateTime.now;

import com.myportfy.account.application.UserService;
import com.myportfy.account.domain.User;
import com.myportfy.account.infrastructure.UserRepository;
import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.content.domain.Post;
import com.myportfy.content.domain.RichTextSanitizer;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.media.application.ImageCleanupService;
import com.myportfy.media.application.ImageStorageService;
import com.myportfy.media.application.ImageUtils;
import com.myportfy.platform.infrastructure.cache.DistributedCache;
import com.myportfy.platform.infrastructure.config.ContentQuotaProperties;
import com.myportfy.portfolio.api.PortfolioDto;
import com.myportfy.portfolio.api.PortfolioItemDto;
import com.myportfy.portfolio.api.PortfolioSectionDto;
import com.myportfy.portfolio.domain.NavbarDto;
import com.myportfy.portfolio.domain.PortfolioItem;
import com.myportfy.portfolio.domain.PortfolioSection;
import com.myportfy.portfolio.domain.SectionType;
import com.myportfy.portfolio.domain.Template;
import com.myportfy.portfolio.infrastructure.PortfolioQueryRepository;
import com.myportfy.portfolio.infrastructure.TemplateRepository;
import com.myportfy.shared.domain.AuthorizationException;
import com.myportfy.shared.domain.ContentQuotaExceededException;
import com.myportfy.shared.domain.InteractionException;
import com.myportfy.shared.domain.ObjectNotFoundException;
import java.io.ByteArrayInputStream;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;
import org.hibernate.Hibernate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
@Slf4j
public class TemplateService {

    private final TemplateRepository templateRepository;
    private final UserService userService;
    private final UserRepository userRepository;

    private final CurrentUserProvider currentUser;
    private final DistributedCache cache;
    private final ImageStorageService imageStorageService;
    private final ImageCleanupService imageCleanup;
    private final PostRepository postRepository;
    private final PortfolioQueryRepository queries;
    private final ContentQuotaProperties quotas;
    private final com.myportfy.social.infrastructure.FollowRepository follows;

    public TemplateService(
            TemplateRepository templateRepository,
            UserService userService,
            UserRepository userRepository,
            CurrentUserProvider currentUser,
            DistributedCache cache,
            ImageStorageService imageStorageService,
            ImageCleanupService imageCleanup,
            PostRepository postRepository,
            PortfolioQueryRepository queries,
            ContentQuotaProperties quotas,
            com.myportfy.social.infrastructure.FollowRepository follows) {
        this.follows = follows;
        this.queries = queries;
        this.quotas = quotas;
        this.postRepository = postRepository;
        this.imageStorageService = imageStorageService;
        this.imageCleanup = imageCleanup;
        this.cache = cache;
        this.currentUser = currentUser;
        this.templateRepository = templateRepository;
        this.userService = userService;
        this.userRepository = userRepository;
    }

    private long portfolioChars(PortfolioDto dto) {
        if (dto == null) return 0;
        long n = len(dto.getDisplayName()) + len(dto.getHeadline()) + len(dto.getBio());
        if (dto.getSections() != null)
            for (var s : dto.getSections()) {
                n += len(s.getTitle()) + len(s.getText());
                if (s.getItems() != null)
                    for (var i : s.getItems())
                        n += len(i.getTitle())
                                + len(i.getSubtitle())
                                + len(i.getDescription())
                                + len(i.getImageUrl())
                                + len(i.getLinkUrl());
            }
        return n;
    }

    private long len(String s) {
        return s == null ? 0 : s.length();
    }

    @Transactional
    public void saveNavbar(NavbarDto navbar) {
        Template template = getOrCreateTemplate(currentUser());
        template.setNavbar(navbar);
        template.setUpdatedAt(now());
        templateRepository.save(template);
    }

    @Transactional
    public PortfolioDto getOrCreateMine() {
        if (currentUser.principal() == null) {
            throw new AuthorizationException("Usuário não autenticado.");
        }
        // Editor em 2 queries de projecao, sem reler o usuario da
        // sessao: o principal ja traz o id. So cai para a entidade
        // quando o portfolio ainda precisa ser criado/completado.
        PortfolioDto projected = queries.byOwnerId(currentUser.id()).dto();
        if (projected != null) {
            return projected;
        }
        return toDto(loadForRead(currentUser()));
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
    private Template loadForRead(User owner) {
        Template template = getOrCreateTemplate(owner);
        boolean itemsPending =
                template.getSections().stream().anyMatch(section -> !Hibernate.isInitialized(section.getItems()));
        if (itemsPending) {
            templateRepository.findSectionsWithItemsByTemplateId(template.getId());
        }
        return template;
    }

    @Transactional
    public PortfolioDto saveMine(PortfolioDto portfolio) {
        // O dono vem sempre da sessão: o corpo da requisição nunca escolhe
        // de quem é o portfólio, então um usuário não altera o de outro.
        long chars = portfolioChars(portfolio);
        if (chars > quotas.portfolioMaxChars())
            throw new ContentQuotaExceededException("Portfólio excede o tamanho máximo permitido.");
        Template template = getOrCreateTemplate(currentUser());
        java.util.Set<String> previousImages = portfolioImageUrls(template);
        applyContent(template, portfolio);
        template.setUpdatedAt(now());
        PortfolioDto saved = toDto(templateRepository.saveAndFlush(template));
        // Foto/logo/imagem de item que saiu do portfólio sai do
        // provedor depois do commit, se ninguém mais referenciar.
        previousImages.removeAll(portfolioImageUrls(template));
        imageCleanup.deleteIfUnreferenced(previousImages);
        cache.evict(publicKey(saved.getUsername()), publicKey(saved.getUsername()) + ":missing");
        return saved;
    }

    /**
     * Upload da foto do portfólio: valida igual ao upload de imagem dos
     * posts (PNG/JPG/WebP, máx. 5MB, magic bytes), remove EXIF/XMP/texto
     * embutido na validação e sobe os bytes pelo provedor plug-and-play,
     * preservando a transparência de PNG
     * recortado. Retorna só a URL: quem persiste no portfólio é o PUT
     * /templates/me, então abandonar o editor não troca a foto pública.
     */
    public String uploadPhoto(MultipartFile file) {
        currentUser();
        byte[] bytes = ImageUtils.validateImageUpload(file);
        String contentType = file.getContentType().toLowerCase(Locale.ROOT);
        String extension =
                switch (contentType) {
                    case "image/png" -> "png";
                    case "image/webp" -> "webp";
                    default -> "jpg";
                };
        return imageStorageService
                .uploadFile(
                        new ByteArrayInputStream(bytes),
                        "PORTFOLIO-" + UUID.randomUUID() + "." + extension,
                        contentType)
                .toString();
    }

    /**
     * Upload da logo em imagem: PNG/JPG/WebP com a validação dos posts
     * ou SVG sanitizado no servidor (sem script/referência externa),
     * hospedado pelo provedor plug-and-play. Retorna só a URL: quem
     * persiste é o PUT /templates/me, então abandonar o editor não
     * troca a logo pública; salvar invalida o cache do público.
     */
    public String uploadLogo(MultipartFile file) {
        currentUser();
        ImageUtils.LogoUpload logo = ImageUtils.validateLogoUpload(file);
        return imageStorageService
                .uploadFile(
                        new ByteArrayInputStream(logo.bytes()),
                        "LOGO-" + UUID.randomUUID() + "." + logo.extension(),
                        logo.contentType())
                .toString();
    }

    private static String publicKey(String username) {
        return "portfolio:public:" + username.toLowerCase();
    }

    private record MissingPortfolio(boolean missing) {}

    @Transactional
    public PortfolioDto getByUsername(String username) {
        String canonical = username == null ? "" : username.trim().toLowerCase(Locale.ROOT);
        // Slug fora do formato nem toca cache/banco: chave livre poluiria
        // o Redis e acordaria o Neon à toa (proteção de cota).
        if (!canonical.matches("[a-z0-9][a-z0-9._-]{0,63}")) {
            throw new ObjectNotFoundException("Portfólio não encontrado.");
        }
        String key = publicKey(canonical);
        PortfolioDto cached = cache.get(key, PortfolioDto.class).orElse(null);
        if (cached != null) {
            // Contadores/followedByMe nunca vêm do cache compartilhado:
            // 1 query indexada mescla o estado atual de quem olha.
            mergeFollowStats(cached, canonical);
            return cached;
        }
        if (cache.get(key + ":missing", MissingPortfolio.class).isPresent()) {
            throw new ObjectNotFoundException("Portfólio não encontrado.");
        }
        try {
            PortfolioDto loaded = loadByUsername(canonical);
            if (loaded.getFollowerCount() == null) {
                // Caminho de entidade (template recém-criado): a
                // projeção não rodou, então mescla as estatísticas.
                mergeFollowStats(loaded, canonical);
            }
            // Só a cópia sem dado social/pessoal vai ao cache.
            Long followerCount = loaded.getFollowerCount();
            Long followingCount = loaded.getFollowingCount();
            Boolean followedByMe = loaded.getFollowedByMe();
            Boolean mutedByMe = loaded.getMutedByMe();
            Boolean blockedByMe = loaded.getBlockedByMe();
            loaded.setFollowerCount(null);
            loaded.setFollowingCount(null);
            loaded.setFollowedByMe(null);
            loaded.setMutedByMe(null);
            loaded.setBlockedByMe(null);
            cache.put(key, loaded, Duration.ofMinutes(10));
            loaded.setFollowerCount(followerCount);
            loaded.setFollowingCount(followingCount);
            loaded.setFollowedByMe(followedByMe);
            loaded.setMutedByMe(mutedByMe);
            loaded.setBlockedByMe(blockedByMe);
            return loaded;
        } catch (ObjectNotFoundException e) {
            cache.put(key + ":missing", new MissingPortfolio(true), Duration.ofSeconds(60));
            throw e;
        }
    }

    private PortfolioDto loadByUsername(String username) {
        // Publico em 2 queries de projecao. Usuario existente sempre
        // tem portfolio publico: quem nunca abriu o editor recebe o
        // padrao (criado nesta primeira leitura, caminho de entidade).
        // 404 apenas para username inexistente.
        long viewerId = currentUser.id() == null ? -1L : currentUser.id();
        PortfolioQueryRepository.Result result = queries.byUsername(username, viewerId);
        if (!result.userExists()) {
            throw new ObjectNotFoundException("Portfólio não encontrado.");
        }
        if (result.dto() != null) {
            return result.dto();
        }
        User owner = userRepository.findByUsernameIgnoreCase(username);
        return toDto(loadForRead(owner));
    }

    private void mergeFollowStats(PortfolioDto dto, String username) {
        long viewerId = currentUser.id() == null ? -1L : currentUser.id();
        follows.stats(username, viewerId).ifPresent(stats -> {
            dto.setFollowerCount(stats.followerCount());
            dto.setFollowingCount(stats.followingCount());
            dto.setFollowedByMe(stats.followedByMe());
            dto.setMutedByMe(stats.mutedByMe());
            dto.setBlockedByMe(stats.blockedByMe());
        });
    }

    private User currentUser() {
        if (currentUser.principal() == null) {
            throw new AuthorizationException("Usuário não autenticado.");
        }
        return userService.findById(currentUser.id());
    }

    private Template getOrCreateTemplate(User owner) {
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
                        applyDefaults(template, owner);
                        template.setUpdatedAt(now());
                        return templateRepository.save(template);
                    }
                    return template;
                })
                .orElseGet(() -> {
                    Template template = new Template();
                    template.setOwner(owner);
                    applyDefaults(template, owner);
                    log.info("Creating default portfolio for user {}", owner.getUsername());
                    return templateRepository.save(template);
                });
    }

    private java.util.Set<String> portfolioImageUrls(Template template) {
        java.util.Set<String> urls = new java.util.HashSet<>();
        if (template.getPhotoUrl() != null) urls.add(template.getPhotoUrl());
        if (template.getLogoImageUrl() != null) urls.add(template.getLogoImageUrl());
        for (PortfolioSection section : template.getSections()) {
            for (PortfolioItem item : section.getItems()) {
                if (item.getImageUrl() != null) urls.add(item.getImageUrl());
            }
        }
        return urls;
    }

    private void applyContent(Template template, PortfolioDto dto) {
        template.setDisplayName(dto.getDisplayName());
        template.setHeadline(dto.getHeadline());
        template.setBio(sanitizeRich(dto.getBio(), 2000, "A bio deve ter no máximo 2000 caracteres."));
        template.setPhotoUrl(dto.getPhotoUrl());
        template.setAccentColor(dto.getAccentColor() != null ? dto.getAccentColor() : "#5CEBAE");
        template.setHeadingFont(dto.getHeadingFont() != null ? dto.getHeadingFont() : "Montserrat");
        template.setBodyFont(dto.getBodyFont() != null ? dto.getBodyFont() : "Open Sans");
        template.setBackgroundColor(blankToNull(dto.getBackgroundColor()));
        template.setTextColor(blankToNull(dto.getTextColor()));
        template.setHeadingColor(blankToNull(dto.getHeadingColor()));
        template.setButtonColor(blankToNull(dto.getButtonColor()));
        template.setButtonTextColor(blankToNull(dto.getButtonTextColor()));
        template.setLogoColor(blankToNull(dto.getLogoColor()));
        template.setLogoText(blankToNull(dto.getLogoText()));
        template.setLogoImageUrl(blankToNull(dto.getLogoImageUrl()));
        template.setLogoImageAlt(blankToNull(dto.getLogoImageAlt()));
        template.setLogoImageHeight(dto.getLogoImageHeight());
        template.setLogoAlignment(blankToNull(dto.getLogoAlignment()));
        template.setCtaText(blankToNull(dto.getCtaText()));
        template.setNavProjectsLabel(blankToNull(dto.getNavProjectsLabel()));
        template.setNavPostsLabel(blankToNull(dto.getNavPostsLabel()));
        template.setNavAboutLabel(blankToNull(dto.getNavAboutLabel()));
        template.setNavContactLabel(blankToNull(dto.getNavContactLabel()));
        template.setShowNavbar(dto.getShowNavbar());
        template.setHeroAlignment(blankToNull(dto.getHeroAlignment()));
        template.setContainerWidth(blankToNull(dto.getContainerWidth()));
        template.setSectionSpacing(blankToNull(dto.getSectionSpacing()));
        template.setBorderRadius(blankToNull(dto.getBorderRadius()));
        template.setButtonStyle(blankToNull(dto.getButtonStyle()));
        template.setPhotoZoom(dto.getPhotoZoom());
        template.setPhotoPositionX(dto.getPhotoPositionX());
        template.setPhotoPositionY(dto.getPhotoPositionY());
        template.setPhotoSize(dto.getPhotoSize());
        template.setPhotoShape(blankToNull(dto.getPhotoShape()));
        template.setPhotoRotation(dto.getPhotoRotation());

        List<PortfolioSectionDto> sectionDtos = dto.getSections() != null ? dto.getSections() : List.of();
        List<PortfolioSection> sections = new ArrayList<>();
        for (int i = 0; i < sectionDtos.size(); i++) {
            PortfolioSectionDto sectionDto = sectionDtos.get(i);
            PortfolioSection section = new PortfolioSection(
                    sectionDto.getType(),
                    sectionDto.getTitle(),
                    // Mesmo tratamento da bio/descrição: texto rico
                    // (rich:v1:) só entra sanitizado, nunca HTML cru
                    // via API direta; texto puro legado passa intacto.
                    sectionDto.getText() == null ? null : RichTextSanitizer.sanitize(sectionDto.getText()),
                    sectionDto.getVisible() == null || sectionDto.getVisible(),
                    sectionDto.getSortOrder() != null ? sectionDto.getSortOrder() : i);
            section.setTemplate(template);
            section.setItemLayout(blankToNull(sectionDto.getItemLayout()));
            section.setItemBackgroundColor(blankToNull(sectionDto.getItemBackgroundColor()));
            section.setItemTextColor(blankToNull(sectionDto.getItemTextColor()));
            section.setItemBorderColor(blankToNull(sectionDto.getItemBorderColor()));
            section.setItemSize(blankToNull(sectionDto.getItemSize()));
            section.setItemSpacing(blankToNull(sectionDto.getItemSpacing()));
            section.setSocialDisplay(blankToNull(sectionDto.getSocialDisplay()));
            section.setTextAlignment(blankToNull(sectionDto.getTextAlignment()));
            section.setTitleAlignment(blankToNull(sectionDto.getTitleAlignment()));
            section.setTitleWidthPercent(sectionDto.getTitleWidthPercent());
            section.setTextWidthPercent(sectionDto.getTextWidthPercent());
            List<PortfolioItemDto> itemDtos = sectionDto.getItems() != null ? sectionDto.getItems() : List.of();
            if (sectionDto.getType() == SectionType.POSTS) {
                validateFeaturedPosts(template, itemDtos);
            }
            boolean postsSection = sectionDto.getType() == SectionType.POSTS;
            for (int j = 0; j < itemDtos.size(); j++) {
                PortfolioItemDto itemDto = itemDtos.get(j);
                // POSTS guarda só o postId: título/descrição/imagem são
                // derivados do post atual na leitura, nunca uma cópia
                // que envelhece (e estoura limite de item ao salvar).
                section.getItems()
                        .add(new PortfolioItem(
                                postsSection ? null : itemDto.getTitle(),
                                postsSection ? null : itemDto.getSubtitle(),
                                postsSection
                                        ? null
                                        : sanitizeRich(
                                                itemDto.getDescription(),
                                                1000,
                                                "A descrição do item deve ter no máximo 1000 caracteres."),
                                postsSection ? null : itemDto.getImageUrl(),
                                postsSection ? null : itemDto.getLinkUrl(),
                                itemDto.getSortOrder() != null ? itemDto.getSortOrder() : j,
                                postsSection ? itemDto.getPostId() : null,
                                postsSection ? null : blankToNull(itemDto.getIcon()),
                                postsSection ? null : blankToNull(itemDto.getKind())));
            }
            sections.add(section);
        }
        template.getSections().clear();
        template.getSections().addAll(sections);
    }

    /** Sanitiza texto rico e aplica o limite sobre o texto puro. */
    private String sanitizeRich(String value, int maxPlainLength, String message) {
        if (value == null) {
            return null;
        }
        String sanitized = RichTextSanitizer.sanitize(value);
        if (RichTextSanitizer.plainLength(sanitized) > maxPlainLength) {
            throw InteractionException.unprocessable("RICH_TEXT_LENGTH", message);
        }
        return sanitized;
    }

    /** Máximo de posts destacados na seção Publicações. */
    static final int MAX_FEATURED_POSTS = 6;

    /**
     * Posts destacados precisam existir, ser do dono do portfólio,
     * não repetir e respeitar o limite da seção.
     */
    private void validateFeaturedPosts(Template template, List<PortfolioItemDto> itemDtos) {
        if (itemDtos.size() > MAX_FEATURED_POSTS) {
            throw InteractionException.unprocessable(
                    "FEATURED_POSTS_LIMIT",
                    "A seção de publicações aceita no máximo " + MAX_FEATURED_POSTS + " posts.");
        }
        java.util.Set<Long> seen = new java.util.HashSet<>();
        for (PortfolioItemDto item : itemDtos) {
            Long postId = item.getPostId();
            if (postId == null || !seen.add(postId)) {
                throw InteractionException.unprocessable(
                        "FEATURED_POST_INVALID", "Selecione posts válidos, sem repetir, para a seção de publicações.");
            }
            Post post = postRepository
                    .findById(postId)
                    .orElseThrow(() -> InteractionException.unprocessable(
                            "FEATURED_POST_INVALID", "Um dos posts selecionados não existe mais."));
            if (post.getAuthor() == null
                    || template.getOwner() == null
                    || !post.getAuthor().getId().equals(template.getOwner().getId())) {
                throw InteractionException.unprocessable(
                        "FEATURED_POST_NOT_OWNED", "Só é possível destacar as suas próprias publicações.");
            }
        }
    }

    /** Conteúdo de exemplo genérico, a partir dos dados do próprio usuário. */
    private void applyDefaults(Template template, User owner) {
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

    private String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private PortfolioSection section(
            Template template, SectionType type, String title, String text, int sortOrder, List<PortfolioItem> items) {
        PortfolioSection section = new PortfolioSection(type, title, text, true, sortOrder);
        section.setTemplate(template);
        section.getItems().addAll(items);
        return section;
    }

    private PortfolioItem item(String title, String subtitle, String description, int sortOrder) {
        return new PortfolioItem(title, subtitle, description, null, null, sortOrder, null, null, null);
    }

    /**
     * Item para o DTO. Na seção POSTS, título/trecho/imagem/contadores
     * vêm do post atual; post apagado some da seção sem quebrar o
     * portfólio (retorna null e é filtrado).
     */
    private PortfolioItemDto toItemDto(SectionType type, PortfolioItem item) {
        if (type == SectionType.POSTS) {
            if (item.getPostId() == null) return null;
            Post post = postRepository.findById(item.getPostId()).orElse(null);
            if (post == null) return null;
            // Trecho e o content do post (sem campo description).
            PortfolioItemDto dto = new PortfolioItemDto(
                    post.getTitle(), null, post.getContent(), post.getImageURL(), null, item.getSortOrder());
            dto.setPostId(post.getId());
            dto.setReactionCount(post.getReactionCount());
            dto.setCommentCount(post.getCommentCount());
            return dto;
        }
        PortfolioItemDto dto = new PortfolioItemDto(
                item.getTitle(),
                item.getSubtitle(),
                item.getDescription(),
                item.getImageUrl(),
                item.getLinkUrl(),
                item.getSortOrder());
        dto.setIcon(item.getIcon());
        dto.setKind(item.getKind());
        return dto;
    }

    private PortfolioDto toDto(Template template) {
        List<PortfolioSectionDto> sections = template.getSections().stream()
                .sorted(Comparator.comparing(
                        PortfolioSection::getSortOrder, Comparator.nullsLast(Comparator.naturalOrder())))
                .map(section -> new PortfolioSectionDto(
                        section.getId(),
                        section.getType(),
                        section.getTitle(),
                        section.getText(),
                        section.getVisible() == null || section.getVisible(),
                        section.getSortOrder(),
                        section.getItemLayout(),
                        section.getItemBackgroundColor(),
                        section.getItemTextColor(),
                        section.getItemBorderColor(),
                        section.getItemSize(),
                        section.getItemSpacing(),
                        section.getSocialDisplay(),
                        section.getTextAlignment(),
                        section.getTitleAlignment(),
                        section.getTitleWidthPercent(),
                        section.getTextWidthPercent(),
                        section.getItems().stream()
                                .sorted(Comparator.comparing(
                                        PortfolioItem::getSortOrder, Comparator.nullsLast(Comparator.naturalOrder())))
                                .map(item -> toItemDto(section.getType(), item))
                                .filter(java.util.Objects::nonNull)
                                .toList()))
                .toList();

        return new PortfolioDto(
                template.getId(),
                template.getOwner() != null ? template.getOwner().getUsername() : null,
                template.getDisplayName(),
                template.getHeadline(),
                template.getBio(),
                template.getPhotoUrl(),
                template.getAccentColor(),
                template.getHeadingFont(),
                template.getBodyFont(),
                template.getBackgroundColor(),
                template.getTextColor(),
                template.getHeadingColor(),
                template.getButtonColor(),
                template.getButtonTextColor(),
                template.getLogoColor(),
                template.getLogoText(),
                template.getLogoImageUrl(),
                template.getLogoImageAlt(),
                template.getLogoImageHeight(),
                template.getLogoAlignment(),
                template.getCtaText(),
                template.getNavProjectsLabel(),
                template.getNavPostsLabel(),
                template.getNavAboutLabel(),
                template.getNavContactLabel(),
                template.getShowNavbar(),
                template.getHeroAlignment(),
                template.getContainerWidth(),
                template.getSectionSpacing(),
                template.getBorderRadius(),
                template.getButtonStyle(),
                template.getPhotoZoom(),
                template.getPhotoPositionX(),
                template.getPhotoPositionY(),
                template.getPhotoSize(),
                template.getPhotoShape(),
                template.getPhotoRotation(),
                null,
                null,
                null,
                null,
                null,
                sections);
    }
}
