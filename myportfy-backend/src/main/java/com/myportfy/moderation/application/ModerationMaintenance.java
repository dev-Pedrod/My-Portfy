package com.myportfy.moderation.application;

import com.myportfy.moderation.infrastructure.ModerationCaseQueries;
import com.myportfy.moderation.infrastructure.ModerationMaintenanceQueries;
import com.myportfy.moderation.infrastructure.ModerationScoreQueries;
import com.myportfy.platform.infrastructure.cache.DistributedCache;
import java.time.Instant;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Manutenção periódica da moderação (auto-restauração, fechamentos, retenção). */
@Service
public class ModerationMaintenance {

    private final ModerationMaintenanceQueries maintenanceQueries;
    private final ModerationScoreQueries scoreQueries;
    private final ModerationCaseQueries caseQueries;
    private final ModerationNotifier notifier;
    private final DistributedCache cache;

    public ModerationMaintenance(
            ModerationMaintenanceQueries maintenanceQueries,
            ModerationScoreQueries scoreQueries,
            ModerationCaseQueries caseQueries,
            ModerationNotifier notifier,
            DistributedCache cache) {
        this.maintenanceQueries = maintenanceQueries;
        this.scoreQueries = scoreQueries;
        this.caseQueries = caseQueries;
        this.notifier = notifier;
        this.cache = cache;
    }

    private void evictFeed() {
        cache.evictByPrefix("content:feed:public:");
    }

    @Transactional
    public int runMaintenance(Instant now) {
        int restored = 0;
        for (Object[] row : maintenanceQueries.expiredAutoHides(now.minusSeconds(24 * 3600))) {
            long caseId = ((Number) row[0]).longValue();
            String targetType = (String) row[1];
            long targetId = ((Number) row[2]).longValue();
            scoreQueries.unhideTarget(targetType, targetId);
            maintenanceQueries.clearAutoHidden(caseId);
            scoreQueries.log(caseId, null, "AUTO_RESTORE_24H", null, null, now);
            caseQueries.caseById(caseId, now).ifPresent(dto -> notifier.notifyAuthor(dto, false));
            restored++;
        }
        maintenanceQueries.closeDeletedTargets(now);
        maintenanceQueries.anonymizeOldReports(now.minusSeconds(180L * 24 * 3600));
        if (restored > 0) {
            evictFeed();
        }
        return restored;
    }
}
