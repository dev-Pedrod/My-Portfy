export type ReportTargetType = 'POST' | 'COMMENT';

export type ReportReason =
  | 'SPAM'
  | 'HARASSMENT'
  | 'HATE'
  | 'SEXUAL'
  | 'VIOLENCE'
  | 'MISINFORMATION'
  | 'COPYRIGHT'
  | 'OTHER';

export const REPORT_REASONS: Array<{ value: ReportReason; label: string }> = [
  { value: 'SPAM', label: 'Spam' },
  { value: 'HARASSMENT', label: 'Assédio' },
  { value: 'HATE', label: 'Discurso de ódio' },
  { value: 'SEXUAL', label: 'Conteúdo sexual' },
  { value: 'VIOLENCE', label: 'Violência' },
  { value: 'MISINFORMATION', label: 'Desinformação' },
  { value: 'COPYRIGHT', label: 'Direitos autorais' },
  { value: 'OTHER', label: 'Outro' },
];

export function reasonLabel(reason?: string | null): string {
  return (
    REPORT_REASONS.find((item) => item.value === reason)?.label ??
    reason ??
    'Outro'
  );
}

/** Denúncia do próprio usuário (GET /reports/me, #757). */
export type MyReport = {
  publicId: string;
  targetType: ReportTargetType;
  snapshot: string | null;
  reason: string;
  status: string;
  createdAt: string;
};

/** Status da denúncia em linguagem simples para a tela (#757). */
export function reportStatusLabel(status: string): string {
  if (status === 'OPEN' || status === 'UNDER_REVIEW') return 'Em análise';
  if (status === 'WITHDRAWN') return 'Retirada';
  return 'Concluída';
}

export type ModerationCase = {
  /** Endereço público do caso nas rotas da fila (#1117). */
  publicId: string;
  targetType: ReportTargetType;
  /** Identificador público do conteúdo denunciado (#1117). */
  targetPublicId: string | null;
  targetAuthorUsername?: string | null;
  riskScore: number;
  scoreComponents?: string | null;
  distinctReporters: number;
  mostCommonReason?: string | null;
  snapshot?: string | null;
  firstReportedAt: string;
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
  action: string;
  reason?: string | null;
  createdAt: string;
};
