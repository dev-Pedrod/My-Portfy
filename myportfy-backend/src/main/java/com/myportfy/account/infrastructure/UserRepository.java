package com.myportfy.account.infrastructure;

import static org.springframework.transaction.annotation.Propagation.REQUIRED;

import com.myportfy.account.api.response.AuthorResponse;
import com.myportfy.account.api.response.UserMeResponse;
import com.myportfy.account.api.response.UserSuggestionResponse;
import com.myportfy.account.domain.User;
import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {
    /** Leitura por id com trava pessimista de escrita. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from _user u where u.id = :id")
    java.util.Optional<User> findByIdForUpdate(@Param("id") Long id);

    User findByEmailIgnoreCase(String email);

    User findByUsernameIgnoreCase(String username);

    /** Existência sem carregar a entidade (só para os fluxos de conflito). */
    boolean existsByEmailIgnoreCase(String email);

    boolean existsByUsernameIgnoreCase(String username);

    /** Resolução do identificador público opaco (#567) para a rota de leitura. */
    java.util.Optional<User> findByPublicId(java.util.UUID publicId);

    /** Sugestões de @menção: projeção enxuta, 1 query, sem entidade. */
    // Sugestao de mencao nao oferece silenciado/bloqueado de quem digita.
    @Query("select new com.myportfy.account.api.response.UserSuggestionResponse(u.publicId, u.username, "
            + "u.fullName) from _user u "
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

    /**
     * Criadores para conhecer (#1061): projeção de autor em 1 query —
     * contas ativas com pelo menos um post visível (o join já exige o
     * post; oculto por moderação não conta como publicado, como no
     * feed), fora o próprio usuário, quem ele já segue e
     * bloqueados/silenciados nos dois sentidos (mesmas exclusões das
     * sugestões de menção). Ordem pelo post mais recente de cada
     * autor; o teto (5) vem no {@code Pageable} de quem chama. O
     * índice {@code idx_post_user_created_at_id} cobre o acesso.
     */
    @Query("select new com.myportfy.account.api.response.AuthorResponse(u.publicId, "
            + "u.username, u.fullName, u.profilePictureURL, u.gender, u.avatarChoice) "
            + "from _post p join p.author u "
            + "where u.disabledAt is null and u.id <> :viewer and p.hiddenAt is null "
            + "and not exists (select 1 from UserFollow uf where uf.followerId = :viewer "
            + "and uf.followingId = u.id) "
            + "and not exists (select 1 from UserMute um where um.muterId = :viewer "
            + "and um.mutedId = u.id and (um.expiresAt is null or um.expiresAt > :now)) "
            + "and not exists (select 1 from UserBlock ub where "
            + "(ub.blockerId = :viewer and ub.blockedId = u.id) "
            + "or (ub.blockerId = u.id and ub.blockedId = :viewer)) "
            + "group by u.id, u.publicId, u.username, u.fullName, u.profilePictureURL, u.gender, u.avatarChoice "
            + "order by max(p.createdAt) desc, u.id")
    List<AuthorResponse> findDiscoverableCreators(
            @Param("viewer") long viewerId,
            @Param("now") java.time.Instant now,
            org.springframework.data.domain.Pageable pageable);

    /** Ids dos @usernames mencionados, 1 query para todos. */
    @Query("select u.id from _user u where u.disabledAt is null " + "and lower(u.username) in :usernames")
    List<Long> findIdsByUsernames(@Param("usernames") java.util.Collection<String> usernames);

    /**
     * Autores de uma página em 1 query, só com os campos do autor enxuto
     * (#925: sem a data de criação da conta): não carrega a entidade
     * (nem roles) por autor nas listagens. O id interno só indexa o lote.
     */
    @Query("select new com.myportfy.account.api.response.AuthorResponse(u.id, u.publicId, "
            + "u.username, u.fullName, "
            + "u.profilePictureURL, u.gender, u.avatarChoice) from _user u where u.id in :ids")
    List<AuthorResponse> findAuthorProjections(@Param("ids") Collection<Long> ids);

    /** Conta do logado em 1 projecao, sem carregar a entidade inteira. */
    @Query("select new com.myportfy.account.api.response.UserMeResponse(u.publicId, u.username, "
            + "u.fullName, u.email, u.profilePictureURL, u.birthDate, u.gender, u.genderDescription, "
            + "u.isEmailEnabled, u.showInteractions, u.biography, u.version, u.viewCountVisibility, u.createdAt, "
            + "u.pendingEmail, u.avatarChoice) from _user u where u.id = :id")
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

    /** Versao de token vigente (revogacao de access JWT pos-troca de senha). */
    @Query("select u.tokenVersion from _user u where u.id = :id")
    java.util.Optional<Long> findTokenVersionById(@Param("id") Long id);

    /**
     * Username da conta desativada ainda dentro da janela de retorno
     * (#763: 30 dias do disabled_at). Nativo pelo mesmo motivo acima;
     * vazio quando nao ha conta, ela esta ativa ou a janela fechou.
     */
    @Query(
            value = "select username from _user where lower(email) = lower(?1) "
                    + "and disabled_at is not null and disabled_at > ?2",
            nativeQuery = true)
    java.util.Optional<String> findDisabledUsernameWithinWindow(String email, java.time.LocalDateTime windowStart);

    /** Volta da exclusao (#763): limpa o disabled_at da conta. */
    @Transactional(propagation = REQUIRED)
    @Modifying
    @Query(value = "update _user set disabled_at = null where lower(email) = lower(?1)", nativeQuery = true)
    int reactivateByEmail(String email);

    /**
     * Id da conta desativada naquele e-mail, se houver (#833).
     * Nativo pelo mesmo motivo das consultas vizinhas: a restrição
     * da entidade esconde desativados do JPA. É a leitura que separa
     * a reativação de verdade (transição) do no-op em conta ativa.
     */
    @Query(
            value = "select id from _user where lower(email) = lower(?1) and disabled_at is not null",
            nativeQuery = true)
    java.util.Optional<Long> findDisabledIdByEmailIgnoreCase(String email);

    /** Conta desativada? Leitura nativa, pelo mesmo motivo acima (#833). */
    @Query(value = "select count(*) > 0 from _user where id = ?1 and disabled_at is not null", nativeQuery = true)
    boolean existsDisabledById(Long id);

    /**
     * Candidatos ao expurgo (#763): desativados ha mais de 30 dias e
     * ainda nao anonimizados (o prefixo removido- e o marcador).
     * Retorna pares (id, public_id) em lote, sem entidade.
     */
    @Query(
            value = "select id, public_id from _user where disabled_at is not null "
                    + "and disabled_at < ?1 and username not like 'removido-%' order by disabled_at limit ?2",
            nativeQuery = true)
    List<Object[]> findPurgeCandidates(java.time.LocalDateTime cutoff, int limit);

    /**
     * Anonimizacao do expurgo (#763): libera username e e-mail e apaga
     * os dados pessoais; o public_id fica como ancora. Senha vira um
     * valor inutilizavel (a conta nunca mais autentica).
     */
    @Transactional(propagation = REQUIRED)
    @Modifying
    @Query(
            value = "update _user set username = ?2, email = ?3, full_name = 'Conta excluída', "
                    + "password = ?4, profile_pictureurl = null, biography = null, "
                    + "gender = null, gender_description = null, birth_date = null, "
                    + "avatar_choice = null where id = ?1",
            nativeQuery = true)
    int anonymizeById(Long id, String username, String email, String unusablePassword);

    /** Expurgo (#763): vinculos OAuth da conta anonimizada. */
    @Transactional(propagation = REQUIRED)
    @Modifying
    @Query(value = "delete from external_identity where user_id = ?1", nativeQuery = true)
    int deleteExternalIdentitiesByUserId(Long userId);

    /** Expurgo (#763): follows dos dois lados da conta anonimizada. */
    @Transactional(propagation = REQUIRED)
    @Modifying
    @Query(value = "delete from user_follow where follower_id = ?1 or following_id = ?1", nativeQuery = true)
    int deleteFollowsByUserId(Long userId);

    /** Expurgo (#763): presets de portfolio da conta anonimizada. */
    @Transactional(propagation = REQUIRED)
    @Modifying
    @Query(value = "delete from _portfolio_preset where owner_id = ?1", nativeQuery = true)
    int deletePortfolioPresetsByOwnerId(Long ownerId);

    /** Expurgo (#763): template de portfolio da conta anonimizada. */
    @Transactional(propagation = REQUIRED)
    @Modifying
    @Query(value = "delete from _template where owner_id = ?1", nativeQuery = true)
    int deletePortfolioTemplateByUserId(Long userId);
}
