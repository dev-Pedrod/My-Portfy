package com.myportfy.content.application;

import com.myportfy.content.api.CategoryMapper;

import com.myportfy.content.domain.Category;
import com.myportfy.content.api.CategoryDto;
import com.myportfy.content.infrastructure.CategoryRepository;
import com.myportfy.content.api.CachedCategoryPage;
import com.myportfy.shared.infrastructure.cache.DistributedCache;
import java.time.Duration;
import org.springframework.data.domain.PageImpl;
import com.myportfy.shared.domain.DataIntegrityException;
import com.myportfy.shared.domain.ObjectNotFoundException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

import static java.time.LocalDateTime.now;

@Service
@Slf4j
public class CategoryService {

    private final String CATEGORY_NOT_FOUND_MESSAGE = "Nenhuma categoria encontrada...";
    private final String DATA_INTEGRITY_MESSAGE = "Não é possível deletar categorias que possuem posts.";

    private final CategoryRepository categoryRepository;
    private final DistributedCache cache;

    public CategoryService(CategoryRepository categoryRepository, DistributedCache cache) {
        this.categoryRepository = categoryRepository;
        this.cache = cache;
    }

    @Transactional(readOnly = true)
    public Page<CategoryDto> findAll(Pageable pageable) {
        log.info("Returning all categories");
        String key = "content:categories:" + pageable.getPageNumber() + ":" + pageable.getPageSize()
                + ":" + pageable.getSort();
        CachedCategoryPage cached = cache.getOrLoad(key, Duration.ofHours(1), CachedCategoryPage.class,
                () -> {
                    Page<CategoryDto> page = categoryRepository.findAll(pageable).map(CategoryMapper::toDto);
                    return new CachedCategoryPage(page.getContent(), page.getTotalElements());
                });
        return new PageImpl<>(cached.content(), pageable, cached.totalElements());
    }

    private void evictCategories() {
        cache.evictByPrefix("content:categories:");
    }



    @Transactional(readOnly = true)
    public CategoryDto findDtoById(Long id) { return CategoryMapper.toDto(findById(id)); }

    @Transactional(readOnly = true)
    public Category findById(Long id) {
        Optional<Category> object = categoryRepository.findById(id);
        log.info("Fetching category by id: {}", id);
        return object.orElseThrow(()  -> {
            log.error("Category with id: {} not found", id);
            return new ObjectNotFoundException(CATEGORY_NOT_FOUND_MESSAGE);
        });
    }

    @Transactional
    public boolean create(Category object) {
        object.setId(null);
        object.setCreatedAt(now());
        log.info("New category created: {}", object.getName());
        categoryRepository.saveAndFlush(object);
        evictCategories();
        return true;
    }


    @Transactional
    public Category update(Category object) {
        Category updateObject = findById(object.getId());
        updateObject.setId(object.getId());
        updateObject.setName(object.getName());
        updateObject.setUpdatedAt(now());
        log.info("Update category: {}", updateObject.getId());
        Category saved = categoryRepository.saveAndFlush(updateObject);
        evictCategories();
        return saved;
    }


    @Transactional
    public void delete(Long id) {
        Category category = findById(id);
        if(!category.getPosts().isEmpty()) {
            log.error("Data integrity violation when trying to delete category by id: {}", id);
            throw new DataIntegrityException(DATA_INTEGRITY_MESSAGE);
        }
        log.info("Deleting category: {}", id);
        categoryRepository.deleteById(id);
        evictCategories();
    }

    @Transactional(readOnly = true)
    public List<Category> findByName(String name) {
        List<Category> object = categoryRepository.findByNameStartsWithIgnoreCase(name);
        if(object.isEmpty()) {
            log.error("Not found category with name: {}", name);
            throw new ObjectNotFoundException(CATEGORY_NOT_FOUND_MESSAGE);
        }
        return object;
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
        java.util.Set<String> wanted = hashtags.stream()
                .map(com.myportfy.shared.mentions.TextTags::normalize)
                .collect(java.util.stream.Collectors.toSet());
        return categoryRepository.findAll().stream()
                .filter(category -> wanted.contains(
                        com.myportfy.shared.mentions.TextTags.normalize(category.getName())))
                .toList();
    }

    public static final String BASE_CATEGORY_NAME = "Geral";

    @Transactional
    public Category findOrCreateBaseCategory() {
        return categoryRepository.findFirstByNameIgnoreCase(BASE_CATEGORY_NAME)
                .orElseGet(() -> {
                    log.info("Base category not found, creating '{}'", BASE_CATEGORY_NAME);
                    Category base = new Category(BASE_CATEGORY_NAME);
                    base.setCreatedAt(now());
                    return categoryRepository.saveAndFlush(base);
                });
    }

    @Transactional()
    public void updateAllCategories(List<Category> objects) {
        log.info("Update all categories: {}", objects);
        categoryRepository.saveAllAndFlush(objects);
        evictCategories();
    }
}
