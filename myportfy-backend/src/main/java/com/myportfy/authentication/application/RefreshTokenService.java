package com.myportfy.authentication.application;

import com.myportfy.account.domain.User;
import com.myportfy.authentication.domain.RefreshToken;
import com.myportfy.authentication.infrastructure.JwtProperties;
import com.myportfy.authentication.infrastructure.RefreshTokenRepository;
import com.myportfy.shared.domain.SessionExpiredException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.HexFormat;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Ciclo de vida do refresh token: emissao no login, rotacao a cada uso,
 * deteccao de reuso com revogacao da familia e revogacao por logout ou
 * troca de senha. So o hash SHA-256 do token vai para o banco. Toda
 * recusa de rotacao registra o motivo ({@link RefreshRefusalReason})
 * no log, sem valor de token, hash ou dado do usuario (#859).
 */
@Service
public class RefreshTokenService {

    private static final Logger log = LoggerFactory.getLogger(RefreshTokenService.class);
    private static final int TOKEN_BYTES = 32;
    /** Corrida legitima entre abas: token substituido ha poucos segundos ainda rotaciona. */
    static final Duration REUSE_LEEWAY = Duration.ofSeconds(10);
    /**
     * Quanto tempo um token morto fica no banco antes da limpeza.
     * Substituido recente precisa continuar existindo para a deteccao
     * de reuso revogar a familia; 7 dias cobre replay tardio sem deixar
     * a tabela crescer para sempre.
     */
    static final Duration CLEANUP_RETENTION = Duration.ofDays(7);

    private final RefreshTokenRepository repository;
    private final Duration refreshTtl;
    private final SecureRandom random = new SecureRandom();

    public RefreshTokenService(RefreshTokenRepository repository, JwtProperties jwt) {
        this.repository = repository;
        this.refreshTtl = Duration.ofMillis(jwt.refreshExpiration());
    }

    public record RotatedSession(User user, UserPrincipal principal, String refreshToken) {}

    /** Principal com roles, montado dentro da transacao da rotacao. */
    private static UserPrincipal principalOf(User user) {
        UserPrincipal principal = new UserPrincipal(
                user.getId(), user.getUsername(), null, java.util.Set.copyOf(user.getRoles()), user.getTokenVersion());
        principal.setEmailConfirmed(Boolean.TRUE.equals(user.getIsEmailEnabled()));
        return principal;
    }

    /** Novo login = nova familia (um dispositivo/sessao revogavel). */
    @Transactional
    public String issue(User user, String userAgent) {
        return create(
                user,
                UUID.randomUUID().toString(),
                userAgent,
                LocalDateTime.now().plus(refreshTtl.multipliedBy(3)));
    }

    @Transactional
    public RotatedSession rotate(String rawToken, String userAgent) {
        if (rawToken == null || rawToken.isBlank()) {
            throw refuse(RefreshRefusalReason.COOKIE_MISSING);
        }
        String tokenHash = hash(rawToken);
        RefreshToken current = repository
                .findByTokenHashForUpdate(tokenHash)
                .orElseThrow(() -> refuse(refusalForMissingToken(tokenHash)));
        LocalDateTime now = LocalDateTime.now();

        if (current.getRevokedAt() != null) {
            throw refuse(RefreshRefusalReason.TOKEN_REVOKED);
        }
        if (current.getUser().getDisabledAt() != null) {
            // Conta desativada nao renova: e aqui, no refresh, que o
            // banco volta a ser consultado sobre quem pode continuar.
            throw refuse(RefreshRefusalReason.ACCOUNT_DISABLED);
        }
        if (current.getReplacedAt() != null) {
            if (current.getReplacedAt().plus(REUSE_LEEWAY).isAfter(now)) {
                // Outra aba rotacionou primeiro; emite um irmao na familia.
                log.info("Refresh rotation raced within the leeway window; sibling token issued");
                return new RotatedSession(
                        current.getUser(),
                        principalOf(current.getUser()),
                        create(current.getUser(), current.getFamilyId(), userAgent, current.getFamilyExpiresAt()));
            }
            // Reuso de token ja substituido: sinal classico de roubo.
            repository.revokeFamily(current.getFamilyId(), now);
            throw refuse(RefreshRefusalReason.TOKEN_REUSED);
        }
        // O teto da familia vem antes da expiracao do token: o
        // create() trunca todo expiresAt no familyExpiresAt, entao no
        // fim natural da familia o token apresentado esta sempre
        // expirado tambem — testar o token primeiro tornava o
        // FAMILY_EXPIRED inalcancavel e o fim da familia saia sem a
        // limpeza de cookies das recusas definitivas (#960).
        if (current.getFamilyExpiresAt().isBefore(now)) {
            current.setRevokedAt(now);
            repository.save(current);
            throw refuse(RefreshRefusalReason.FAMILY_EXPIRED);
        }
        if (current.getExpiresAt().isBefore(now)) {
            current.setRevokedAt(now);
            repository.save(current);
            throw refuse(RefreshRefusalReason.TOKEN_EXPIRED);
        }
        current.setReplacedAt(now);
        repository.save(current);
        return new RotatedSession(
                current.getUser(),
                principalOf(current.getUser()),
                create(current.getUser(), current.getFamilyId(), userAgent, current.getFamilyExpiresAt()));
    }

    /**
     * Motivo quando a busca por hash nao encontra o token: ou o hash
     * nao existe, ou o token e de conta desativada — o join fetch no
     * usuario esconde a linha dele sob a @SQLRestriction (disabled_at
     * is null), e a leitura nativa do repositorio separa os dois casos.
     */
    private RefreshRefusalReason refusalForMissingToken(String tokenHash) {
        boolean ownerDisabled = repository.findTokenOwnerDisabled(tokenHash).orElse(false);
        return ownerDisabled ? RefreshRefusalReason.ACCOUNT_DISABLED : RefreshRefusalReason.TOKEN_UNKNOWN;
    }

    /**
     * Registra o motivo da recusa (#859) e devolve a excecao generica
     * de sessao expirada: a resposta ao cliente nao distingue os casos.
     * O motivo viaja na excecao so para a camada HTTP decidir a
     * limpeza dos cookies (#910); no corpo da resposta, nada muda.
     */
    private static SessionExpiredException refuse(RefreshRefusalReason reason) {
        log.warn("Refresh refused: reason={}", reason);
        return new RefreshRefusedException(reason);
    }

    /** Logout: revoga a familia do token apresentado (idempotente). */
    @Transactional
    public void revoke(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            return;
        }
        repository
                .findByTokenHashForUpdate(hash(rawToken))
                .ifPresent(token -> repository.revokeFamily(token.getFamilyId(), LocalDateTime.now()));
    }

    /**
     * Limpeza periodica (RefreshTokenCleanupJob): apaga expirados,
     * substituidos e revogados alem da retencao. Token ativo e
     * substituido recente (janela de deteccao de reuso) ficam.
     */
    @Transactional
    public int cleanUpDeadTokens(LocalDateTime now) {
        return repository.deleteDeadBefore(now.minus(CLEANUP_RETENTION));
    }

    /** Troca/reset de senha derruba todas as sessoes do usuario. */
    @Transactional
    public void revokeAllForUser(Long userId) {
        repository.revokeAllForUser(userId, LocalDateTime.now());
    }

    private String create(User user, String familyId, String userAgent, LocalDateTime familyExpiresAt) {
        byte[] bytes = new byte[TOKEN_BYTES];
        random.nextBytes(bytes);
        String raw = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime expiresAt = now.plus(refreshTtl);
        if (expiresAt.isAfter(familyExpiresAt)) {
            expiresAt = familyExpiresAt;
        }
        repository.save(
                new RefreshToken(user, familyId, hash(raw), truncate(userAgent), now, expiresAt, familyExpiresAt));
        return raw;
    }

    static String hash(String raw) {
        try {
            return HexFormat.of()
                    .formatHex(MessageDigest.getInstance("SHA-256").digest(raw.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 indisponivel nesta JVM.", e);
        }
    }

    private static String truncate(String userAgent) {
        if (userAgent == null) {
            return null;
        }
        return userAgent.length() <= 255 ? userAgent : userAgent.substring(0, 255);
    }
}
