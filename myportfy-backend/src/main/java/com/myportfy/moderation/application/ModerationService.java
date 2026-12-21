package com.myportfy.moderation.application;

import com.myportfy.identity.api.CurrentUserProvider;
import com.myportfy.identity.application.ConfirmedUser;
import com.myportfy.identity.domain.Role;
import com.myportfy.identity.domain.User;
import com.myportfy.moderation.api.ModerationDtos.ModerationCaseDto;
import com.myportfy.moderation.api.ModerationDtos.ModerationCasePage;
import com.myportfy.moderation.api.ModerationDtos.ModerationLogDto;
import com.myportfy.moderation.api.ModerationDtos.ReportReceipt;
import com.myportfy.moderation.api.ModerationDtos.ReportRequest;
import com.myportfy.moderation.infrastructure.ModerationRepository;
import com.myportfy.shared.domain.InteractionException;
import com.myportfy.shared.infrastructure.cache.DistributedCache;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Denúncia e moderação.
 *
 * <p>Score de risco determinístico e explicável, recalculado na
 * inserção da denúncia a partir dos agregados do caso (1 query
 * indexada): {@code severidade × (0.5 + confiança média) ×
 * (1 + ln(1 + velocidade/hora)) × (1 + ln(1 + alcance) / 4) ×
 * (1 + 0.5 × casos anteriores actioned do autor, teto 4)}.
 * Componentes gravados no caso e no log.</p>
 *
 * <p>Ocultação automática só em caso extremo, com todas as condições
 * juntas (motivo grave, score acima do limiar configurável, mínimo
 * de denunciantes distintos confiáveis e velocidade alta); nasce em
 * modo sombra, é temporária, nunca apaga nem pune, autor é
 * notificado com caminho de contestação e volta sozinho em 24h sem
 * revisão humana.</p>
 *
 * <p>Denunciante anônimo para o denunciado; autor não é notificado
 * da denúncia, só da consequência; contagem não é pública.</p>
 */
@Service
public class ModerationService {

    private static final Set<String> REASONS = Set.of(
            "SPAM", "HARASSMENT", "HATE", "SEXUAL", "VIOLENCE",
            "MISINFORMATION", "COPYRIGHT", "OTHER");

    private final ConfirmedUser confirmedUser;
    private final CurrentUserProvider currentUser;
    private final ModerationRepository moderation;
    private final ModerationProperties properties;
    private final ModerationNotifier notifier;
    private final DistributedCache cache;

    public ModerationService(ConfirmedUser confirmedUser,
                             CurrentUserProvider currentUser,
                             ModerationRepository moderation,
                             ModerationProperties properties,
                             ModerationNotifier notifier,
                             DistributedCache cache) {
        this.confirmedUser = confirmedUser;
        this.currentUser = currentUser;
        this.moderation = moderation;
        this.properties = properties;
        this.notifier = notifier;
        this.cache = cache;
    }

    @Transactional
    public ReportReceipt report(ReportRequest request) {
        User reporter = confirmedUser.require();
        String targetType = normalizeTargetType(request.targetType());
        String reason = normalizeReason(request.reason());
        String details = sanitize(request.details());
        long targetId = request.targetId();
        ModerationRepository.Target target = ("POST".equals(targetType)
                ? moderation.postTarget(targetId)
                : moderation.commentTarget(targetId))
                .orElseThrow(() -> InteractionException.notFound(
                        "TARGET_NOT_FOUND", "Conteúdo não encontrado."));
        if (target.authorId() == reporter.getId()) {
            throw InteractionException.unprocessable(
                    "CANNOT_REPORT_OWN_CONTENT",
                    "Você não pode denunciar o próprio conteúdo.");
        }
        // Denúncia repetida é idempotente: mesma resposta da primeira,
        // sem revelar estado interno nem distinguir nova de repetida.
        var existing = moderation.openReportId(
                reporter.getId(), targetType, targetId);
        if (existing.isPresent()) {
            return new ReportReceipt(existing.get(), "OPEN");
        }
        Instant now = Instant.now();
        long caseId = moderation.openCaseId(targetType, targetId)
                .orElseGet(() -> moderation.insertCase(
                        targetType, targetId, target.authorId(), now));
        long reportId;
        try {
            reportId = moderation.insertReport(
                    reporter.getId(), caseId, targetType, targetId,
                    target.authorId(), reason, details,
                    truncate(target.snapshot(), 4000), now);
        } catch (DataIntegrityViolationException e) {
            // Corrida com a mesma denúncia: devolve a existente.
            return moderation.openReportId(
                            reporter.getId(), targetType, targetId)
                    .map(id -> new ReportReceipt(id, "OPEN"))
                    .orElseThrow(() -> e);
        }
        recalculate(caseId, targetType, targetId, target.authorId(), now);
        return new ReportReceipt(reportId, "OPEN");
    }

    /** Retirada pelo denunciante; caso sem denúncias abertas fecha. */
    @Transactional
    public void withdraw(long reportId) {
        User reporter = confirmedUser.require();
        Instant now = Instant.now();
        int updated = moderation.withdrawReport(
                reportId, reporter.getId(), now);
        if (updated == 0) {
            throw InteractionException.notFound(
                    "REPORT_NOT_FOUND", "Denúncia não encontrada.");
        }
        moderation.reportCaseId(reportId).ifPresent(caseId -> {
            if (moderation.openReportsInCase(caseId) == 0) {
                // Caso auto-ocultado sem denúncia aberta não pode
                // ficar oculto para sempre: restaura e notifica.
                moderation.caseById(caseId, now)
                        .filter(ModerationCaseDto::targetHidden)
                        .ifPresent(current -> {
                            moderation.unhideTarget(
                                    current.targetType(),
                                    current.targetId());
                            moderation.clearAutoHidden(caseId);
                            notifier.notifyAuthor(current, false);
                            evictFeed();
                        });
                moderation.closeCaseWithdrawn(caseId, now);
            }
        });
    }

    @Transactional(readOnly = true)
    public ModerationCasePage queue(String cursorRaw, Integer sizeRaw) {
        return queue(cursorRaw, sizeRaw, false);
    }

    /**
     * Fila de revisão ou, com {@code resolvedHidden}, casos já
     * resolvidos cujo alvo continua oculto (restauráveis).
     */
    @Transactional(readOnly = true)
    public ModerationCasePage queue(String cursorRaw, Integer sizeRaw,
                                    boolean resolvedHidden) {
        requireAdmin();
        int size = sizeRaw == null ? 20 : Math.max(1, Math.min(sizeRaw, 50));
        QueueCursor cursor = QueueCursor.decode(cursorRaw);
        Instant now = Instant.now();
        List<ModerationCaseDto> rows = moderation.queue(
                cursor == null ? Double.MAX_VALUE : cursor.score(),
                cursor == null ? Instant.EPOCH : cursor.first(),
                cursor == null ? Long.MAX_VALUE : cursor.id(),
                size + 1, now, resolvedHidden);
        boolean hasNext = rows.size() > size;
        List<ModerationCaseDto> items = hasNext
                ? rows.subList(0, size) : rows;
        String nextCursor = hasNext && !items.isEmpty()
                ? QueueCursor.encode(items.get(items.size() - 1)) : null;
        return new ModerationCasePage(items, nextCursor);
    }

    @Transactional(readOnly = true)
    public List<ModerationLogDto> caseLog(long caseId) {
        requireAdmin();
        return moderation.caseLog(caseId);
    }

    /**
     * Descartar: fecha sem ação e a confiança dos denunciantes cai.
     * Se o alvo estava auto-ocultado, descartar restaura o conteúdo
     * e notifica o autor (nunca oculto para sempre).
     */
    @Transactional
    public ModerationCaseDto dismiss(long caseId, String reason) {
        long adminId = requireAdmin();
        ModerationCaseDto current = openCase(caseId);
        Instant now = Instant.now();
        if (current.targetHidden()) {
            moderation.unhideTarget(
                    current.targetType(), current.targetId());
            moderation.clearAutoHidden(caseId);
        }
        moderation.resolveCase(caseId, "DISMISSED", "DISMISSED",
                "DISMISSED", adminId, now);
        moderation.log(caseId, adminId, "DISMISS", sanitize(reason),
                current.scoreComponents(), now);
        learnTrust(caseId, false, now);
        if (current.targetHidden()) {
            notifier.notifyAuthor(current, false);
            evictFeed();
        }
        return moderation.caseById(caseId, now).orElseThrow();
    }

    /** Ocultar: some das listagens e do link direto para terceiros. */
    @Transactional
    public ModerationCaseDto hide(long caseId, String reason) {
        long adminId = requireAdmin();
        ModerationCaseDto current = openCase(caseId);
        Instant now = Instant.now();
        moderation.hideTarget(current.targetType(), current.targetId(), now);
        moderation.resolveCase(caseId, "ACTIONED", "ACTIONED",
                "HIDDEN", adminId, now);
        moderation.log(caseId, adminId, "HIDE", sanitize(reason),
                current.scoreComponents(), now);
        learnTrust(caseId, true, now);
        notifier.notifyAuthor(current, true);
        evictFeed();
        return moderation.caseById(caseId, now).orElseThrow();
    }

    /** Remover: apaga o conteúdo (post some; comentário soft-delete). */
    @Transactional
    public ModerationCaseDto remove(long caseId, String reason) {
        long adminId = requireAdmin();
        ModerationCaseDto current = openCase(caseId);
        Instant now = Instant.now();
        notifier.removeTarget(current);
        moderation.resolveCase(caseId, "ACTIONED", "ACTIONED",
                "REMOVED", adminId, now);
        moderation.log(caseId, adminId, "REMOVE", sanitize(reason),
                current.scoreComponents(), now);
        learnTrust(caseId, true, now);
        notifier.notifyAuthor(current, true);
        evictFeed();
        return moderation.caseById(caseId, now).orElseThrow();
    }

    /**
     * Restaurar conteúdo ocultado e fechar o caso como descartado.
     * Também vale para caso já resolvido (ex.: ocultação manual
     * ACTIONED) cujo alvo continua oculto: é o caminho de volta de
     * uma ocultação por engano, exposto na consulta de resolvidos
     * ocultos. Resolvido sem alvo oculto continua 409.
     */
    @Transactional
    public ModerationCaseDto restore(long caseId, String reason) {
        long adminId = requireAdmin();
        ModerationCaseDto current = moderation
                .caseById(caseId, Instant.now())
                .orElseThrow(() -> InteractionException.notFound(
                        "CASE_NOT_FOUND", "Caso não encontrado."));
        boolean open = "OPEN".equals(current.status())
                || "UNDER_REVIEW".equals(current.status());
        if (!open && !current.targetHidden()) {
            throw new InteractionException(HttpStatus.CONFLICT,
                    "CASE_ALREADY_RESOLVED", "Este caso já foi resolvido.");
        }
        Instant now = Instant.now();
        moderation.unhideTarget(current.targetType(), current.targetId());
        moderation.clearAutoHidden(caseId);
        moderation.resolveCase(caseId, "DISMISSED", "DISMISSED",
                "RESTORED", adminId, now);
        moderation.log(caseId, adminId, "RESTORE", sanitize(reason),
                current.scoreComponents(), now);
        notifier.notifyAuthor(current, false);
        evictFeed();
        return moderation.caseById(caseId, now).orElseThrow();
    }

    /**
     * Restauração automática em 24h sem revisão + fechamento de alvo
     * excluído + retenção LGPD. Chamado pelo job; testável direto.
     */
    @Transactional
    public int runMaintenance(Instant now) {
        int restored = 0;
        for (Object[] row : moderation.expiredAutoHides(
                now.minusSeconds(24 * 3600))) {
            long caseId = ((Number) row[0]).longValue();
            String targetType = (String) row[1];
            long targetId = ((Number) row[2]).longValue();
            moderation.unhideTarget(targetType, targetId);
            moderation.clearAutoHidden(caseId);
            moderation.log(caseId, null, "AUTO_RESTORE_24H", null,
                    null, now);
            moderation.caseById(caseId, now)
                    .ifPresent(dto -> notifier.notifyAuthor(dto, false));
            restored++;
        }
        moderation.closeDeletedTargets(now);
        moderation.anonymizeOldReports(now.minusSeconds(180L * 24 * 3600));
        if (restored > 0) {
            evictFeed();
        }
        return restored;
    }

    private void recalculate(long caseId, String targetType, long targetId,
                             long authorId, Instant now) {
        ModerationRepository.CaseAggregates agg = moderation.aggregates(
                caseId, targetType, targetId, authorId, now);
        double velocityFactor = 1 + Math.log(1 + agg.reportsLastHour());
        double reachFactor = 1 + Math.log(1 + agg.reach()) / 4;
        double historyFactor = 1 + 0.5 * Math.min(agg.priorActionedCases(), 4);
        double trustFactor = 0.5 + agg.averageTrust();
        double score = agg.maxSeverity() * trustFactor * velocityFactor
                * reachFactor * historyFactor;
        String components = "{"
                + "\"severity\":" + agg.maxSeverity()
                + ",\"averageTrust\":" + round(agg.averageTrust())
                + ",\"trustedReporters\":" + agg.trustedReporters()
                + ",\"distinctReporters\":" + agg.distinctReporters()
                + ",\"reportsLastHour\":" + agg.reportsLastHour()
                + ",\"velocityFactor\":" + round(velocityFactor)
                + ",\"reach\":" + agg.reach()
                + ",\"reachFactor\":" + round(reachFactor)
                + ",\"priorActionedCases\":" + agg.priorActionedCases()
                + ",\"historyFactor\":" + round(historyFactor)
                + ",\"score\":" + round(score)
                + "}";
        boolean extreme = agg.maxSeverity() >= 4
                && score >= properties.autoHideScoreThreshold()
                && agg.trustedReporters()
                        >= properties.autoHideMinTrustedReporters()
                && agg.reportsLastHour()
                        >= properties.autoHideVelocityPerHour();
        Instant sla = now.plusSeconds(slaSeconds(score, extreme));
        moderation.updateCaseScore(caseId, score, components,
                agg.distinctReporters(), now, sla,
                extreme && !properties.autoHideEnabled());
        if (!extreme) {
            return;
        }
        if (!properties.autoHideEnabled()) {
            moderation.log(caseId, null, "SHADOW_WOULD_HIDE", null,
                    components, now);
            return;
        }
        moderation.hideTarget(targetType, targetId, now);
        moderation.markAutoHidden(caseId, now);
        moderation.log(caseId, null, "AUTO_HIDE", null, components, now);
        moderation.caseById(caseId, now)
                .ifPresent(dto -> notifier.notifyAuthor(dto, true));
        evictFeed();
    }

    private long slaSeconds(double score, boolean extreme) {
        if (extreme || score >= 50) return 4 * 3600;
        if (score >= 25) return 24 * 3600;
        if (score >= 10) return 72 * 3600;
        return 7 * 24 * 3600;
    }

    private ModerationCaseDto openCase(long caseId) {
        ModerationCaseDto current = moderation.caseById(caseId, Instant.now())
                .orElseThrow(() -> InteractionException.notFound(
                        "CASE_NOT_FOUND", "Caso não encontrado."));
        if (!"OPEN".equals(current.status())
                && !"UNDER_REVIEW".equals(current.status())) {
            throw new InteractionException(HttpStatus.CONFLICT,
                    "CASE_ALREADY_RESOLVED", "Este caso já foi resolvido.");
        }
        return current;
    }

    private void learnTrust(long caseId, boolean actioned, Instant now) {
        for (Long reporterId : moderation.reporterIds(caseId)) {
            moderation.learnTrust(reporterId, actioned, now);
        }
    }

    private long requireAdmin() {
        Long id = currentUser.id();
        if (id == null) {
            throw new InteractionException(HttpStatus.UNAUTHORIZED,
                    "UNAUTHORIZED", "Você precisa estar logado.");
        }
        if (!currentUser.hasRole(Role.ADMIN)) {
            throw InteractionException.forbidden(
                    "MODERATION_FORBIDDEN",
                    "A fila de moderação é só para administradores.");
        }
        return id;
    }

    private void evictFeed() {
        cache.evictByPrefix("content:feed:public:");
    }

    private String normalizeTargetType(String value) {
        String normalized = value == null ? ""
                : value.trim().toUpperCase(Locale.ROOT);
        if (!normalized.equals("POST") && !normalized.equals("COMMENT")) {
            throw InteractionException.unprocessable(
                    "REPORT_TARGET_INVALID", "Tipo de conteúdo inválido.");
        }
        return normalized;
    }

    private String normalizeReason(String value) {
        String normalized = value == null ? ""
                : value.trim().toUpperCase(Locale.ROOT);
        if (!REASONS.contains(normalized)) {
            throw InteractionException.unprocessable(
                    "REPORT_REASON_INVALID", "Motivo de denúncia inválido.");
        }
        return normalized;
    }

    /** Detalhe sem HTML e com teto, para snapshot/fila seguros. */
    private String sanitize(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        String clean = value.replaceAll("<[^>]*>", "").trim();
        return clean.isEmpty() ? null : truncate(clean, 1000);
    }

    private String truncate(String value, int max) {
        if (value == null) {
            return null;
        }
        return value.length() <= max ? value : value.substring(0, max);
    }

    private double round(double value) {
        return Math.round(value * 100.0) / 100.0;
    }

    /** Cursor opaco da fila (score desc, first asc, id asc). */
    private record QueueCursor(double score, Instant first, long id) {
        static String encode(ModerationCaseDto last) {
            String raw = last.riskScore() + "|" + last.firstReportedAt()
                    + "|" + last.id();
            return Base64.getUrlEncoder().withoutPadding()
                    .encodeToString(raw.getBytes(StandardCharsets.UTF_8));
        }

        static QueueCursor decode(String raw) {
            if (raw == null || raw.isBlank()) {
                return null;
            }
            try {
                String decoded = new String(
                        Base64.getUrlDecoder().decode(raw),
                        StandardCharsets.UTF_8);
                String[] parts = decoded.split("\\|");
                return new QueueCursor(
                        Double.parseDouble(parts[0]),
                        Instant.parse(parts[1]),
                        Long.parseLong(parts[2]));
            } catch (Exception e) {
                throw InteractionException.unprocessable(
                        "INVALID_CURSOR", "Cursor de paginação inválido.");
            }
        }
    }
}
