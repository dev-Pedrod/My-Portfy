package com.myportfy.moderation.application;

import com.myportfy.moderation.infrastructure.ModerationCaseQueries;
import com.myportfy.moderation.infrastructure.ModerationScoreQueries;
import com.myportfy.platform.infrastructure.cache.DistributedCache;
import java.time.Instant;
import org.springframework.stereotype.Component;

/** Score de risco, SLA, ocultação automática e aprendizado de confiança. */
@Component
class ModerationRisk {

    private final ModerationScoreQueries scoreQueries;
    private final ModerationCaseQueries caseQueries;
    private final ModerationProperties properties;
    private final ModerationNotifier notifier;
    private final DistributedCache cache;

    ModerationRisk(
            ModerationScoreQueries scoreQueries,
            ModerationCaseQueries caseQueries,
            ModerationProperties properties,
            ModerationNotifier notifier,
            DistributedCache cache) {
        this.scoreQueries = scoreQueries;
        this.caseQueries = caseQueries;
        this.properties = properties;
        this.notifier = notifier;
        this.cache = cache;
    }

    void recalculate(long caseId, String targetType, long targetId, long authorId, Instant now) {
        ModerationScoreQueries.CaseAggregates agg =
                scoreQueries.aggregates(caseId, targetType, targetId, authorId, now);
        double velocityFactor = 1 + Math.log(1 + agg.reportsLastHour());
        double reachFactor = 1 + Math.log(1 + agg.reach()) / 4;
        double historyFactor = 1 + 0.5 * Math.min(agg.priorActionedCases(), 4);
        double trustFactor = 0.5 + agg.averageTrust();
        double score = agg.maxSeverity() * trustFactor * velocityFactor * reachFactor * historyFactor;
        String components = "{"
                + "\"severity\":" + agg.maxSeverity()
                + ",\"averageTrust\":" + ModerationText.round(agg.averageTrust())
                + ",\"trustedReporters\":" + agg.trustedReporters()
                + ",\"distinctReporters\":" + agg.distinctReporters()
                + ",\"reportsLastHour\":" + agg.reportsLastHour()
                + ",\"velocityFactor\":" + ModerationText.round(velocityFactor)
                + ",\"reach\":" + agg.reach()
                + ",\"reachFactor\":" + ModerationText.round(reachFactor)
                + ",\"priorActionedCases\":" + agg.priorActionedCases()
                + ",\"historyFactor\":" + ModerationText.round(historyFactor)
                + ",\"score\":" + ModerationText.round(score)
                + "}";
        boolean extreme = agg.maxSeverity() >= 4
                && score >= properties.autoHideScoreThreshold()
                && agg.trustedReporters() >= properties.autoHideMinTrustedReporters()
                && agg.reportsLastHour() >= properties.autoHideVelocityPerHour();
        Instant sla = now.plusSeconds(slaSeconds(score, extreme));
        scoreQueries.updateCaseScore(
                caseId, score, components, agg.distinctReporters(), now, sla, extreme && !properties.autoHideEnabled());
        if (!extreme) {
            return;
        }
        if (!properties.autoHideEnabled()) {
            scoreQueries.log(caseId, null, "SHADOW_WOULD_HIDE", null, components, now);
            return;
        }
        scoreQueries.hideTarget(targetType, targetId, now);
        scoreQueries.markAutoHidden(caseId, now);
        scoreQueries.log(caseId, null, "AUTO_HIDE", null, components, now);
        caseQueries.caseById(caseId, now).ifPresent(dto -> notifier.notifyAuthor(dto, true));
        cache.evictByPrefix("content:feed:public:");
    }

    private long slaSeconds(double score, boolean extreme) {
        if (extreme || score >= 50) return 4 * 3600;
        if (score >= 25) return 24 * 3600;
        if (score >= 10) return 72 * 3600;
        return 7 * 24 * 3600;
    }

    void learnTrust(long caseId, boolean actioned, Instant now) {
        for (Long reporterId : scoreQueries.reporterIds(caseId)) {
            scoreQueries.learnTrust(reporterId, actioned, now);
        }
    }
}
