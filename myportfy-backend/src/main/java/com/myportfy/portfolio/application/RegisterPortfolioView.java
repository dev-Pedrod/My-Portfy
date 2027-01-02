package com.myportfy.portfolio.application;

import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.portfolio.infrastructure.PortfolioViewRepository;
import com.myportfy.shared.domain.ObjectNotFoundException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.UUID;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Registro de visualização única da página pública do portfólio
 * (#879): o beacon do cliente avisa que a página foi efetivamente
 * exibida e a visita conta uma vez por (portfólio, visitante). A
 * chave é decidida aqui, no momento do registro: com sessão
 * válida, a conta ({@code viewer_user_id}); sem sessão (ou com
 * sessão inválida, que nem autentica), o visitante anônimo pelo
 * hash do cookie {@code visitor_id} — nunca as duas, e sem costura
 * retroativa entre cookie e conta (visitar deslogado e logar
 * depois pode contar 1 + 1 no mês: caso de borda aceito no
 * desenho). O dono não conta no próprio portfólio, como o autor
 * não conta no próprio post (#621).
 *
 * <p>O valor cru do cookie nunca é persistido nem logado: o banco
 * guarda só o SHA-256 dele (o valor tem 128 bits aleatórios, então
 * o hash basta como pseudonimização — LGPD, docs/data-retention.md).</p>
 */
@Service
public class RegisterPortfolioView {

    public static final String VISITOR_COOKIE = "visitor_id";

    private static final Duration VISITOR_COOKIE_MAX_AGE = Duration.ofDays(365);
    private static final SecureRandom RANDOM = new SecureRandom();

    private final PortfolioViewRepository views;
    private final CurrentUserProvider currentUser;

    public RegisterPortfolioView(PortfolioViewRepository views, CurrentUserProvider currentUser) {
        this.views = views;
        this.currentUser = currentUser;
    }

    /**
     * Registra a visita (idempotente por visitante) e devolve o
     * valor cru de um {@code visitor_id} novo para o controller
     * devolver em {@code Set-Cookie} — a primeira visita anônima já
     * conta, sem viagem extra. {@code null} quando nenhum cookie
     * novo é devido (visita por conta ou cookie já apresentado).
     */
    @Transactional
    public String register(String rawPublicId, String visitorCookieValue) {
        PortfolioViewRepository.Target target = views.findTarget(parsePublicId(rawPublicId))
                .orElseThrow(() -> new ObjectNotFoundException("Portfólio não encontrado."));
        Long viewerId = currentUser.id();
        if (viewerId != null) {
            if (viewerId.longValue() != target.ownerUserId()) {
                views.registerByViewer(target.templateId(), target.ownerUserId(), viewerId, Instant.now());
            }
            return null;
        }
        if (visitorCookieValue != null && !visitorCookieValue.isBlank()) {
            views.registerByVisitor(target.templateId(), target.ownerUserId(), hash(visitorCookieValue), Instant.now());
            return null;
        }
        String newVisitorId = generateVisitorId();
        views.registerByVisitor(target.templateId(), target.ownerUserId(), hash(newVisitorId), Instant.now());
        return newVisitorId;
    }

    /**
     * Cookie do visitante: primário, httpOnly. O Path é a raiz
     * (#906): quem decide se o cookie volta é o navegador, pelo
     * caminho que ELE vê — {@code /api/templates} atrás do proxy
     * da Netlify, {@code /templates} na origem direta de
     * desenvolvimento — e o servidor recebe {@code /templates}
     * nos dois casos, sem como distinguir a topologia. Só a raiz
     * casa com os dois. O custo é o cookie acompanhar as demais
     * chamadas à API da mesma origem: ele é opaco (128 bits
     * aleatórios, sem dado pessoal), lido só por este beacon e
     * guardado no servidor apenas como hash.
     */
    public static ResponseCookie visitorCookie(String value) {
        return ResponseCookie.from(VISITOR_COOKIE, value)
                .httpOnly(true)
                .secure(true)
                .sameSite("Lax")
                .path("/")
                .maxAge(VISITOR_COOKIE_MAX_AGE)
                .build();
    }

    /** Só o publicId (UUID) endereça o portfólio: outro formato é 404, como no detalhe do post (#592). */
    private static UUID parsePublicId(String rawPublicId) {
        try {
            return UUID.fromString(rawPublicId);
        } catch (IllegalArgumentException | NullPointerException notUuid) {
            throw new ObjectNotFoundException("Portfólio não encontrado.");
        }
    }

    private static String generateVisitorId() {
        byte[] value = new byte[16];
        RANDOM.nextBytes(value);
        return HexFormat.of().formatHex(value);
    }

    private static String hash(String visitorId) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(visitorId.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 indisponível", e);
        }
    }
}
