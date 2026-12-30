package com.myportfy.moderation.application;

import com.myportfy.moderation.api.request.ReportRequest;
import com.myportfy.moderation.api.response.MyReportResponse;
import java.util.List;
import org.springframework.stereotype.Service;

/**
 * Fachada da moderação: denúncia e retirada em {@link ReportContent},
 * ações do administrador sobre o caso em {@link ModerationCases}.
 */
@Service
public class ModerationService {

    private final ReportContent reportContent;
    private final ModerationCases cases;

    public ModerationService(ReportContent reportContent, ModerationCases cases) {
        this.reportContent = reportContent;
        this.cases = cases;
    }

    public void report(ReportRequest request) {
        reportContent.report(request);
    }

    /** Retirada pelo denunciante; caso sem denúncias abertas fecha. */
    public void withdraw(String reportRef) {
        reportContent.withdraw(reportRef);
    }

    /** Denúncias do próprio usuário (Configurações, #757). */
    public List<MyReportResponse> myReports() {
        return reportContent.myReports();
    }

    public void dismiss(String caseRef, String reason) {
        cases.dismiss(caseRef, reason);
    }

    /** Ocultar: some das listagens e do link direto para terceiros. */
    public void hide(String caseRef, String reason) {
        cases.hide(caseRef, reason);
    }

    /** Remover: apaga o conteúdo (post some; comentário soft-delete). */
    public void remove(String caseRef, String reason) {
        cases.remove(caseRef, reason);
    }

    /** Restaurar conteúdo ocultado e fechar o caso como descartado. */
    public void restore(String caseRef, String reason) {
        cases.restore(caseRef, reason);
    }
}
