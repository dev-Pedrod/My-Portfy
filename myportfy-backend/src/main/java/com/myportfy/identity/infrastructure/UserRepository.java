package com.myportfy.identity.infrastructure;

import com.myportfy.identity.api.UserGetDto;
import com.myportfy.identity.domain.User;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

import static org.springframework.transaction.annotation.Propagation.REQUIRED;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {
    List<User> findByFullNameStartsWithIgnoreCase(String fullName);
    User findByEmailIgnoreCase(String email);
    User findByUsernameIgnoreCase(String username);
    List<User> findByUsernameStartsWithIgnoreCase(String username);

    /**
     * Autores de uma página em 1 query, só com os campos públicos do DTO:
     * não carrega a entidade (nem roles eager) por autor nas listagens.
     */
    @Query("select new com.myportfy.identity.api.UserGetDto(u.id, u.createdAt, "
            + "u.updatedAt, u.disabledAt, u.username, u.fullName, "
            + "u.profilePictureURL, u.gender) from _user u where u.id in :ids")
    List<UserGetDto> findAuthorProjections(@Param("ids") Collection<Long> ids);

    @Transactional(propagation = REQUIRED)
    @Modifying
    @Query("UPDATE _user x SET x.isEmailEnabled = TRUE WHERE x.id = ?1")
    void enableEmail(Long id);

    @Transactional(propagation = REQUIRED)
    @Modifying
    @Query("UPDATE _user x SET x.disabledAt = null WHERE x.email =?1")
    void reactivateUser(String email);
}
