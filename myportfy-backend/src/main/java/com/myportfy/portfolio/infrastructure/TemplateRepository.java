package com.myportfy.portfolio.infrastructure;

import com.myportfy.portfolio.domain.Template;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface TemplateRepository extends JpaRepository<Template, Long> {

    // JOIN FETCH das seções (e itens via batch) para montar o DTO sem N+1.
    @Query("SELECT DISTINCT t FROM _template t LEFT JOIN FETCH t.sections WHERE t.owner.id = :ownerId")
    Optional<Template> findByOwnerId(Long ownerId);

    @Query("SELECT DISTINCT t FROM _template t LEFT JOIN FETCH t.sections " +
            "WHERE LOWER(t.owner.username) = LOWER(:username)")
    Optional<Template> findByOwnerUsername(String username);
}
