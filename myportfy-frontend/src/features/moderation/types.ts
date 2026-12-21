export type ReportTargetType = "POST" | "COMMENT";

export type ReportReason =
  | "SPAM"
  | "HARASSMENT"
  | "HATE"
  | "SEXUAL"
  | "VIOLENCE"
  | "MISINFORMATION"
  | "COPYRIGHT"
  | "OTHER";

export const REPORT_REASONS: Array<{ value: ReportReason; label: string }> = [
  { value: "SPAM", label: "Spam" },
  { value: "HARASSMENT", label: "Assédio" },
  { value: "HATE", label: "Discurso de ódio" },
  { value: "SEXUAL", label: "Conteúdo sexual" },
  { value: "VIOLENCE", label: "Violência" },
  { value: "MISINFORMATION", label: "Desinformação" },
  { value: "COPYRIGHT", label: "Direitos autorais" },
  { value: "OTHER", label: "Outro" },
];

export function reasonLabel(reason?: string | null): string {
  return (
    REPORT_REASONS.find((item) => item.value === reason)?.label ??
    reason ??
    "Outro"
  );
}

export type ModerationCase = {
  id: number;
  targetType: ReportTargetType;
  targetId: number;
  targetAuthorId: number;
  targetAuthorUsername?: string | null;
  status: string;
  riskScore: number;
  scoreComponents?: string | null;
  distinctReporters: number;
  mostCommonReason?: string | null;
  snapshot?: string | null;
  firstReportedAt: string;
  lastReportedAt: string;
  slaDueAt?: string | null;
  slaOverdue: boolean;
  autoHiddenAt?: string | null;
  shadowWouldHide: boolean;
  targetHidden: boolean;
};

export type ModerationCasePage = {
  items: ModerationCase[];
  nextCursor: string | null;
};

export type ModerationLogEntry = {
  id: number;
  action: string;
  reason?: string | null;
  components?: string | null;
  moderatorId?: number | null;
  createdAt: string;
};
