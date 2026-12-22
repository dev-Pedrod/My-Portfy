package com.myportfy.content.infrastructure;

import com.myportfy.content.domain.Category;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface CategoryRepository extends JpaRepository<Category, Long> {
    List<Category> findByNameStartsWithIgnoreCase(String name);

    Optional<Category> findFirstByNameIgnoreCase(String name);
}
