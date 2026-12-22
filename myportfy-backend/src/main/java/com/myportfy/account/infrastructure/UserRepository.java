package com.myportfy.account.infrastructure;

import static org.springframework.transaction.annotation.Propagation.REQUIRED;

import com.myportfy.account.api.response.UserMeResponse;
import com.myportfy.account.api.response.UserResponse;
import com.myportfy.account.api.response.UserSuggestionResponse;
import com.myportfy.account.domain.User;
import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {
    /**
     * Busca pública por prefixo do nome: projeção DTO (sem entidade,
     * e-mail ou roles), paginada pelo chamador com teto de 20.
     */
    @Query(
            value = "select new com.myportfy.account.api.response.UserResponse(u.id, u.createdAt, "
                    + "u.updatedAt, u.disabledAt, u.username, u.fullName, "
                    + "u.profilePictureURL, u.gender) from _user u "
                    + "where u.disabledAt is null "
                    + "and lower(u.fullName) like lower(concat(:name, '%')) "
                    + "order by u.username",
            countQuery = "select count(u) from _user u where u.disabledAt is null "
                    + "and lower(u.fullName) like lower(concat(:name, '%'))")
    Page<UserResponse> findPublicByFullNamePrefix(@Param("name") String name, Pageable pageable);

    /** Idem findPublicByFullNamePrefix, por prefixo do username. */
    @Query(
            value = "select new com.myportfy.account.api.response.UserResponse(u.id, u.createdAt, "
                    + "u.updatedAt, u.disabledAt, u.username, u.fullName, "
                    + "u.profilePictureURL, u.gender) from _user u "
                    + "where u.disabledAt is null "
                    + "and lower(u.username) like lower(concat(:username, '%')) "
                    + "order by u.username",
            countQuery = "select count(u) from _user u where u.disabledAt is null "
                    + "and lower(u.username) like lower(concat(:username, '%'))")
    Page<UserResponse> findPublicByUsernamePrefix(@Param("username") String username, Pageable pageable);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from _user u where u.id = :id")
    java.util.Optional<User> findByIdForUpdate(@Param("id") Long id);

    User findByEmailIgnoreCase(String email);

    User findByUsernameIgnoreCase(String username);

    /** Sugestões de @menção: projeção enxuta, 1 query, sem entidade. */
    // Sugestao de mencao nao oferece silenciado/bloqueado de quem digita.
    @Query("select new com.myportfy.account.api.response.UserSuggestionResponse(u.id, u.username, "
            + "u.fullName, u.profilePictureURL) from _user u "
            + "where u.disabledAt is null and (lower(u.username) like lower(concat(:q, '%')) "
            + "or lower(u.fullName) like lower(concat('%', :q, '%'))) "
            + "and not exists (select 1 from UserMute um where um.muterId = :viewer "
            + "and um.mutedId = u.id and (um.expiresAt is null or um.expiresAt > :now)) "
            + "and not exists (select 1 from UserBlock ub where "
            + "(ub.blockerId = :viewer and ub.blockedId = u.id) "
            + "or (ub.blockerId = u.id and ub.blockedId = :viewer)) "
            + "order by u.username")
    List<UserSuggestionResponse> findSuggestions(
            @Param("q") String q,
            @Param("viewer") long viewerId,
            @Param("now") java.time.Instant now,
            org.springframework.data.domain.Pageable pageable);

    /** Ids dos @usernames mencionados, 1 query para todos. */
    @Query("select u.id from _user u where u.disabledAt is null " + "and lower(u.username) in :usernames")
    List<Long> findIdsByUsernames(@Param("usernames") java.util.Collection<String> usernames);

    /**
     * Autores de uma página em 1 query, só com os campos públicos do DTO:
     * não carrega a entidade (nem roles) por autor nas listagens.
     */
    @Query("select new com.myportfy.account.api.response.UserResponse(u.id, u.createdAt, "
            + "u.updatedAt, u.disabledAt, u.username, u.fullName, "
            + "u.profilePictureURL, u.gender) from _user u where u.id in :ids")
    List<UserResponse> findAuthorProjections(@Param("ids") Collection<Long> ids);

    /** Conta do logado em 1 projecao, sem carregar a entidade inteira. */
    @Query("select new com.myportfy.account.api.response.UserMeResponse(u.id, u.username, "
            + "u.fullName, u.email, u.profilePictureURL, u.birthDate, u.gender, "
            + "u.isEmailEnabled, u.showInteractions, u.biography) from _user u where u.id = :id")
    java.util.Optional<UserMeResponse> findMeById(@Param("id") Long id);
    // Autenticação (login e filtro JWT) roda fora de transação e precisa
    // das roles para montar as authorities: fetch join inicializa a
    // coleção LAZY na mesma query, sem LazyInitializationException e sem
    // o segundo select que o EAGER fazia a cada requisição autenticada.
    @Query("SELECT u FROM _user u LEFT JOIN FETCH u.roles "
            + "WHERE LOWER(u.username) = LOWER(?1) AND u.disabledAt IS NULL")
    User findWithRolesByUsernameIgnoreCase(String username);

    @Query("SELECT u FROM _user u LEFT JOIN FETCH u.roles "
            + "WHERE LOWER(u.email) = LOWER(?1) AND u.disabledAt IS NULL")
    User findWithRolesByEmailIgnoreCase(String email);

    @Transactional(propagation = REQUIRED)
    @Modifying
    @Query("UPDATE _user x SET x.isEmailEnabled = TRUE WHERE x.id = ?1")
    void enableEmail(Long id);

    @Transactional(propagation = REQUIRED)
    @Modifying
    @Query("UPDATE _user x SET x.disabledAt = null WHERE x.email =?1" + " AND x.username NOT LIKE 'deleted-%'")
    void reactivateUser(String email);

    /** Versao de token vigente (revogacao de access JWT pos-troca de senha). */
    @Query("select u.tokenVersion from _user u where u.id = :id")
    java.util.Optional<Long> findTokenVersionById(@Param("id") Long id);

    /**
     * Reativacao so dispara para conta desativada existente. Nativo
     * porque o @SQLRestriction da entidade esconde desativados das
     * queries JPQL/derivadas.
     */
    @Query(
            value = "select count(*) > 0 from _user " + "where lower(email) = lower(?1) and disabled_at is not null",
            nativeQuery = true)
    boolean existsDisabledByEmailIgnoreCase(String email);
}
