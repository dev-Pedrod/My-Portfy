package com.myportfy.services.serviceImpl;

import com.myportfy.domain.Category;
import com.myportfy.dto.category.CategoryDto;
import com.myportfy.repositories.CategoryRepository;
import com.myportfy.services.ICategoryService;
import com.myportfy.services.exceptions.DataIntegrityException;
import com.myportfy.services.exceptions.ObjectNotFoundException;
import lombok.extern.slf4j.Slf4j;
import org.modelmapper.ModelMapper;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

import static java.time.LocalDateTime.now;

@Service
@Slf4j
public class CategoryServiceImpl implements ICategoryService {

    private final String CATEGORY_NOT_FOUND_MESSAGE = "Nenhuma categoria encontrada... 😥";
    private final String DATA_INTEGRITY_MESSAGE = "Não é possível deletar categorias que possuem posts.";

    private final CategoryRepository categoryRepository;
    private final ModelMapper modelMapper;

    public CategoryServiceImpl(CategoryRepository categoryRepository, ModelMapper modelMapper) {
        this.categoryRepository = categoryRepository;
        this.modelMapper = modelMapper;
    }

    @Override
    @Transactional(readOnly = true)
    public Page<CategoryDto> findAll(Pageable pageable) {
        log.info("Returning all categories");
        return categoryRepository.findAll(pageable).map(x -> modelMapper.map(x, CategoryDto.class));
    }

    @Override
    public Page<?> findAllGeneric(Pageable pageable) {
        return null;
    }


    @Override
    @Transactional(readOnly = true)
    public Category findById(Long id) {
        Optional<Category> object = categoryRepository.findById(id);
        log.info("Fetching category by id: {}", id);
        return object.orElseThrow(()  -> {
            log.error("Category with id: {} not found", id);
            return new ObjectNotFoundException(CATEGORY_NOT_FOUND_MESSAGE);
        });
    }

    @Override
    @Transactional
    public boolean create(Category object) {
        object.setId(null);
        object.setCreatedAt(now());
        log.info("New category created: {}", object.getName());
        categoryRepository.saveAndFlush(object);
        return true;
    }

    @Override
    public void create(Category object, Object arg) {}

    @Override
    @Transactional
    public Category update(Category object) {
        Category updateObject = findById(object.getId());
        updateObject.setId(object.getId());
        updateObject.setName(object.getName());
        updateObject.setUpdatedAt(now());
        log.info("Update category: {}", updateObject.getId());
        return categoryRepository.saveAndFlush(updateObject);
    }

    @Override
    public Category update(Category object, Object arg) {
        return null;
    }

    @Override
    @Transactional
    public void delete(Long id) {
        Category category = findById(id);
        if(!category.getPosts().isEmpty()) {
            log.error("Data integrity violation when trying to delete category by id: {}", id);
            throw new DataIntegrityException(DATA_INTEGRITY_MESSAGE);
        }
        log.info("Deleting category: {}", id);
        categoryRepository.deleteById(id);
    }

    @Override
    @Transactional(readOnly = true)
    public List<Category> findByName(String name) {
        List<Category> object = categoryRepository.findByNameStartsWithIgnoreCase(name);
        if(object.isEmpty()) {
            log.error("Not found category with name: {}", name);
            throw new ObjectNotFoundException(CATEGORY_NOT_FOUND_MESSAGE);
        }
        return object;
    }

    @Override
    @Transactional(readOnly = true)
    public List<Category> findAllById(List<Long> categoriesIds) {
        log.info("Fetching all categories by ids: {}", categoriesIds);
        return categoryRepository.findAllById(categoriesIds);
    }

    public static final String BASE_CATEGORY_NAME = "Geral";

    @Override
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

    @Override
    @Transactional()
    public void updateAllCategories(List<Category> objects) {
        log.info("Update all categories: {}", objects);
        categoryRepository.saveAllAndFlush(objects);
    }
}
