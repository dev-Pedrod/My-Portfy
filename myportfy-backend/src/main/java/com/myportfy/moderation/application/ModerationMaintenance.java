package com.myportfy.moderation.application;

import com.myportfy.moderation.infrastructure.ModerationCaseQueries;
import com.myportfy.moderation.infrastructure.ModerationMaintenanceQueries;
import com.myportfy.moderation.infrastructure.ModerationScoreQueries;
import jakarta.persistence.Tuple;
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

    public ModerationMaintenance(
            ModerationMaintenanceQueries maintenanceQueries,
            ModerationScoreQueries scoreQueries,
            ModerationCaseQueries caseQueries,
            ModerationNotifier notifier) {
        this.maintenanceQueries = maintenanceQueries;
        this.scoreQueries = scoreQueries;
        this.caseQueries = caseQueries;
        this.notifier = notifier;
    }

    @Transactional
    public int runMaintenance(Instant now) {
        int restored = 0;
        for (Tuple row : maintenanceQueries.expiredAutoHides(now.minusSeconds(24 * 3600))) {
            long caseId = ((Number) row.get("case_id")).longValue();
            String targetType = (String) row.get("target_type");
            long targetId = ((Number) row.get("target_id")).longValue();
            scoreQueries.unhideTarget(targetType, targetId);
            maintenanceQueries.clearAutoHidden(caseId);
            scoreQueries.log(caseId, null, "AUTO_RESTORE_24H", null, null, now);
            caseQueries.caseDataById(caseId).ifPresent(data -> notifier.notifyAuthor(data, ModerationOutcome.RESTORED));
            restored++;
        }
        maintenanceQueries.closeDeletedTargets(now);
        maintenanceQueries.anonymizeOldReports(now.minusSeconds(180L * 24 * 3600));
        return restored;
    }
}
