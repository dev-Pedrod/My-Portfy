package com.myportfy.authentication.application;

import com.myportfy.account.application.ExternalUserRegistration;
import com.myportfy.account.application.UserService;
import com.myportfy.account.domain.User;
import com.myportfy.authentication.domain.ExternalIdentity;
import com.myportfy.authentication.domain.ExternalProvider;
import com.myportfy.authentication.infrastructure.ExternalIdentityRepository;
import com.myportfy.authentication.infrastructure.OAuthProperties;
import com.myportfy.authentication.infrastructure.oauth.ExternalProviderRegistry;
import com.myportfy.authentication.infrastructure.oauth.PendingAuthorization;
import com.myportfy.authentication.infrastructure.oauth.PendingAuthorizationStore;
import com.myportfy.platform.application.ratelimit.ClientIpResolver;
import com.myportfy.platform.application.ratelimit.RateLimiter;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Optional;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Callback do login social: confere o state contra o cookie
 * assinado, troca o código pelo perfil no adaptador e resolve o
 * desfecho — login, cadastro, vínculo ou conflito. Vínculo por
 * e-mail só com prova dos dois lados (decisão de 2026-12-23): o
 * provedor afirma o e-mail como verificado e a conta dona dele já
 * está confirmada — aí vincula e entra. E-mail não verificado ou
 * conta não confirmada com o mesmo e-mail é conflito, sem mescla
 * e sem sessão. Nada de token, código ou verificador é logado;
 * as falhas registram só o motivo estável.
 */
@Service
@Slf4j
public class CompleteExternalLogin {

    public enum Outcome {
        LOGGED_IN,
        LINKED,
        CONFLICT,
        LINK_CONFLICT,
        FAILED
    }

    /**
     * Usuário resolvido e, no login/cadastro, o principal da sessão
     * a abrir — montado dentro da transação, com as roles já
     * inicializadas para o token ser emitido fora dela.
     */
    public record Result(Outcome outcome, User user, UserPrincipal principal) {

        static Result loggedIn(User user) {
            return new Result(
                    Outcome.LOGGED_IN,
                    user,
                    new UserPrincipal(
                            user.getId(),
                            user.getUsername(),
                            user.getPassword(),
                            user.getRoles(),
                            user.getTokenVersion()));
        }
    }

    private final ExternalProviderRegistry providers;
    private final PendingAuthorizationStore pendingStore;
    private final ExternalIdentityRepository identities;
    private final UserService users;
    private final ExternalUserRegistration registration;
    private final ExternalAccountCreator accountCreator;
    private final OAuthProperties oauth;
    private final RateLimiter rateLimiter;
    private final ClientIpResolver clientIp;
    private final CurrentUserProvider currentUser;
    private final TransactionTemplate transactions;

    public CompleteExternalLogin(
            ExternalProviderRegistry providers,
            PendingAuthorizationStore pendingStore,
            ExternalIdentityRepository identities,
            UserService users,
            ExternalUserRegistration registration,
            ExternalAccountCreator accountCreator,
            OAuthProperties oauth,
            RateLimiter rateLimiter,
            ClientIpResolver clientIp,
            CurrentUserProvider currentUser,
            PlatformTransactionManager transactionManager) {
        this.providers = providers;
        this.pendingStore = pendingStore;
        this.identities = identities;
        this.users = users;
        this.registration = registration;
        this.accountCreator = accountCreator;
        this.oauth = oauth;
        this.rateLimiter = rateLimiter;
        this.clientIp = clientIp;
        this.currentUser = currentUser;
        this.transactions = new TransactionTemplate(transactionManager);
    }

    /** A tentativa é de uso único: o controller descarta o cookie pendente ao fim de qualquer callback. */
    public void discardPending(HttpServletResponse response) {
        pendingStore.clear(response);
    }

    /**
     * Sem transação neste método (#507): o rate limit, a leitura do
     * cookie pendente e a troca do código no provedor (HTTP síncrono,
     * até 3 chamadas de 10s) rodam sem segurar conexão do pool. Só a
     * resolução — vínculo ou login/cadastro — abre transação, via
     * {@link #resolveInTransaction}.
     */
    public Result complete(ExternalProvider provider, String code, String state, HttpServletRequest request) {
        RateLimiter.Decision decision =
                rateLimiter.tryAcquire("oauth:callback:ip:" + clientIp.resolve(request), 30, Duration.ofMinutes(10));
        if (!decision.allowed()) {
            return failed("rate_limited");
        }
        Optional<PendingAuthorization> pending = pendingStore.read(request);
        if (pending.isEmpty() || pending.get().provider() != provider || code == null || code.isBlank()) {
            return failed("missing_pending");
        }
        if (state == null || !constantTimeEquals(state, pending.get().state())) {
            return failed("state_mismatch");
        }
        ExternalIdentityProvider adapter = providers.find(provider).orElse(null);
        if (adapter == null) {
            return failed("provider_disabled");
        }
        ExternalProfile profile;
        try {
            profile = adapter.exchangeCode(
                    code,
                    pending.get().codeVerifier(),
                    oauth.redirectUri(provider.name().toLowerCase()),
                    pending.get().nonce());
        } catch (RuntimeException e) {
            return failed("exchange_failed");
        }
        if (profile == null
                || profile.providerUserId() == null
                || profile.providerUserId().isBlank()) {
            return failed("invalid_profile");
        }
        try {
            return resolveInTransaction(pending.get(), provider, profile);
        } catch (RuntimeException e) {
            // Conta desativada some das consultas (SQLRestriction) e
            // estoura como não encontrada: no callback, qualquer
            // falha de resolução é um login que não aconteceu.
            return failed("resolution_failed");
        }
    }

    /** Persistência do callback: atômica, na própria transação curta. */
    private Result resolveInTransaction(
            PendingAuthorization pending, ExternalProvider provider, ExternalProfile profile) {
        return transactions.execute(
                status -> pending.link() ? link(pending, profile) : loginOrSignup(provider, profile));
    }

    private Result link(PendingAuthorization pending, ExternalProfile profile) {
        Long userId = pending.userId();
        if (userId == null) {
            return failed("link_without_user");
        }
        // O vínculo só vale com a sessão do mesmo usuário ativa no
        // callback: o cookie pendente sozinho não prova que quem
        // conclui o fluxo é quem o iniciou (logout ou troca de conta
        // na janela do cookie não pode vincular na conta anterior).
        Long sessionUserId = currentUser.id();
        if (sessionUserId == null || !sessionUserId.equals(userId)) {
            return failed("link_session_mismatch");
        }
        Optional<ExternalIdentity> existing =
                identities.findByProviderAndProviderUserId(pending.provider(), profile.providerUserId());
        if (existing.isPresent()) {
            // Já é da própria conta: vínculo repetido é sucesso; de
            // outra conta, conflito — a identidade não troca de dono.
            return existing.get().getUserId().equals(userId)
                    ? new Result(Outcome.LINKED, users.findById(userId), null)
                    : new Result(Outcome.LINK_CONFLICT, null, null);
        }
        if (identities.findByUserIdAndProvider(userId, pending.provider()).isPresent()) {
            return new Result(Outcome.LINK_CONFLICT, null, null);
        }
        identities.save(new ExternalIdentity(
                userId,
                pending.provider(),
                profile.providerUserId(),
                profile.email(),
                profile.emailVerified(),
                LocalDateTime.now()));
        log.info("External identity linked: provider={} userId={}", pending.provider(), userId);
        return new Result(Outcome.LINKED, users.findById(userId), null);
    }

    private Result loginOrSignup(ExternalProvider provider, ExternalProfile profile) {
        Optional<ExternalIdentity> existing =
                identities.findByProviderAndProviderUserId(provider, profile.providerUserId());
        if (existing.isPresent()) {
            ExternalIdentity identity = existing.get();
            identity.setLastLoginAt(LocalDateTime.now());
            identities.save(identity);
            return Result.loggedIn(users.findById(identity.getUserId()));
        }
        if (profile.email() != null && registration.emailInUse(profile.email())) {
            User owner = users.findByEmailIgnoreCase(profile.email());
            if (profile.emailVerified() && owner.getIsEmailEnabled()) {
                // E-mail verificado pelo provedor + conta confirmada:
                // os dois lados provaram a posse do mesmo e-mail —
                // vincula e entra, sem a fricção do vínculo manual.
                identities.save(new ExternalIdentity(
                        owner.getId(), provider, profile.providerUserId(), profile.email(), true, LocalDateTime.now()));
                log.info(
                        "External identity auto-linked by verified email: provider={} userId={}",
                        provider,
                        owner.getId());
                return Result.loggedIn(owner);
            }
            // Sem a prova completa (e-mail não verificado ou conta
            // ainda não confirmada), nada é mesclado nem vinculado.
            // A pessoa entra pelo meio atual e vincula logada.
            log.info("External login conflict by email: provider={}", provider);
            return new Result(Outcome.CONFLICT, null, null);
        }
        if (profile.email() == null || profile.email().isBlank()) {
            return failed("missing_email");
        }
        User created = accountCreator.createAccount(provider, profile);
        log.info("External signup completed: provider={} userId={}", provider, created.getId());
        return Result.loggedIn(created);
    }

    private static Result failed(String reason) {
        log.info("External login failed: reason={}", reason);
        return new Result(Outcome.FAILED, null, null);
    }

    private static boolean constantTimeEquals(String a, String b) {
        return java.security.MessageDigest.isEqual(
                a.getBytes(java.nio.charset.StandardCharsets.UTF_8),
                b.getBytes(java.nio.charset.StandardCharsets.UTF_8));
    }
}
