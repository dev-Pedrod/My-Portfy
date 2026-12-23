package com.myportfy.content.application;

import static java.time.LocalDateTime.now;

import com.myportfy.content.api.response.CachedCategoryPage;
import com.myportfy.content.api.response.CategoryMapper;
import com.myportfy.content.api.response.CategoryResponse;
import com.myportfy.content.domain.Category;
import com.myportfy.content.domain.TextTags;
import com.myportfy.content.infrastructure.CategoryRepository;
import com.myportfy.platform.infrastructure.cache.DistributedCache;
import java.time.Duration;
import java.util.List;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Slf4j
public class CategoryService {

    private final CategoryRepository categoryRepository;
    private final DistributedCache cache;

    public CategoryService(CategoryRepository categoryRepository, DistributedCache cache) {
        this.categoryRepository = categoryRepository;
        this.cache = cache;
    }

    @Transactional(readOnly = true)
    public Page<CategoryResponse> findAll(Pageable pageable) {
        log.info("Returning all categories");
        String key = "content:categories:" + pageable.getPageNumber() + ":" + pageable.getPageSize() + ":"
                + pageable.getSort();
        CachedCategoryPage cached = cache.getOrLoad(key, Duration.ofHours(1), CachedCategoryPage.class, () -> {
            Page<CategoryResponse> page = categoryRepository.findAll(pageable).map(CategoryMapper::toResponse);
            return new CachedCategoryPage(page.getContent(), page.getTotalElements());
        });
        return new PageImpl<>(cached.content(), pageable, cached.totalElements());
    }

    @Transactional(readOnly = true)
    public List<Category> findAllById(List<Long> categoriesIds) {
        log.info("Fetching all categories by ids: {}", categoriesIds);
        return categoryRepository.findAllById(categoriesIds);
    }

    /**
     * Hashtags do texto -> categorias existentes (1 query; a lista é
     * pequena). Hashtag sem categoria correspondente é só texto.
     */
    @Transactional(readOnly = true)
    public List<Category> resolveHashtags(java.util.Set<String> hashtags) {
        if (hashtags == null || hashtags.isEmpty()) return List.of();
        java.util.Set<String> wanted =
                hashtags.stream().map(TextTags::normalize).collect(java.util.stream.Collectors.toSet());
        return categoryRepository.findAll().stream()
                .filter(category -> wanted.contains(TextTags.normalize(category.getName())))
                .toList();
    }

    public static final String BASE_CATEGORY_NAME = "Geral";

    @Transactional
    public Category findOrCreateBaseCategory() {
        return categoryRepository.findFirstByNameIgnoreCase(BASE_CATEGORY_NAME).orElseGet(() -> {
            log.info("Base category not found, creating '{}'", BASE_CATEGORY_NAME);
            Category base = new Category(BASE_CATEGORY_NAME);
            base.setCreatedAt(now());
            return categoryRepository.saveAndFlush(base);
        });
    }
}
