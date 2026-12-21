import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";

import { useAuth } from "../../../auth";
import { getApiErrorMessage } from "../../../../shared/api/api-error";
import { useToast } from "../../../../shared/ui/toast";
import { reportContent } from "../../api/moderation";
import {
  REPORT_REASONS,
  type ReportReason,
  type ReportTargetType,
} from "../../types";
import * as Styled from "./styles";

type ReportDialogProps = {
  targetType: ReportTargetType;
  targetId: number;
  onClose: () => void;
};

/**
 * Denunciar post/comentário: motivo de lista fechada e detalhe
 * opcional. O autor não sabe quem denunciou nem quantas denúncias há.
 */
export const ReportDialog = ({
  targetType,
  targetId,
  onClose,
}: ReportDialogProps) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [reason, setReason] = useState<ReportReason>("SPAM");
  const [details, setDetails] = useState("");
  const [pending, setPending] = useState(false);
  const label = targetType === "POST" ? "publicação" : "comentário";

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const submit = async () => {
    if (!user) {
      navigate("/signin");
      return;
    }
    setPending(true);
    try {
      await reportContent({
        targetType,
        targetId,
        reason,
        details: details.trim() || undefined,
      });
      showToast(
        "Denúncia enviada. Obrigado por ajudar a manter a comunidade segura.",
        true,
      );
      onClose();
    } catch (error) {
      showToast(
        getApiErrorMessage(error, "Não foi possível enviar a denúncia."),
        false,
      );
    } finally {
      setPending(false);
    }
  };

  return createPortal(
    <>
      <Styled.Overlay onClick={onClose} />
      <Styled.Dialog
        role="dialog"
        aria-modal="true"
        aria-label={`Denunciar ${label}`}
      >
        <Styled.Title>Denunciar {label}</Styled.Title>
        <Styled.Text>
          Conte o motivo. Quem publicou não sabe quem denunciou, e a
          denúncia só vira ação depois de revisão.
        </Styled.Text>
        <Styled.ReasonList role="radiogroup" aria-label="Motivo da denúncia">
          {REPORT_REASONS.map((option) => (
            <Styled.ReasonOption
              key={option.value}
              $selected={reason === option.value}
            >
              <input
                type="radio"
                name="report-reason"
                value={option.value}
                checked={reason === option.value}
                onChange={() => setReason(option.value)}
              />
              {option.label}
            </Styled.ReasonOption>
          ))}
        </Styled.ReasonList>
        <Styled.Details
          aria-label="Detalhes da denúncia (opcional)"
          placeholder="Detalhes (opcional)"
          maxLength={1000}
          value={details}
          onChange={(event) => setDetails(event.target.value)}
        />
        <Styled.Actions>
          <Styled.CancelButton
            type="button"
            disabled={pending}
            onClick={onClose}
          >
            Cancelar
          </Styled.CancelButton>
          <Styled.ConfirmButton
            type="button"
            disabled={pending}
            onClick={() => void submit()}
          >
            {pending ? "Enviando..." : "Enviar denúncia"}
          </Styled.ConfirmButton>
        </Styled.Actions>
      </Styled.Dialog>
    </>,
    document.body,
  );
};
