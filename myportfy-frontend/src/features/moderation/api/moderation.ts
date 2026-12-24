import { api } from '../../../shared/api/client';
import type {
  ModerationCase,
  ModerationCasePage,
  ModerationLogEntry,
  ReportReason,
  ReportTargetType,
} from '../types';

export async function reportContent(data: {
  targetType: ReportTargetType;
  /** Comentário é denunciado pelo identificador público (#571). */
  targetPublicId?: string;
  reason: ReportReason;
  details?: string;
}): Promise<void> {
  // 204 sem corpo: a confirmação para o usuário é o fechamento do
  // diálogo, não um recibo.
  await api.post('/reports', data);
}

export async function getModerationQueue(cursor?: string, hidden = false) {
  const response = await api.get<ModerationCasePage>('/moderation/cases', {
    params: {
      size: 20,
      ...(cursor ? { cursor } : {}),
      ...(hidden ? { hidden: true } : {}),
    },
  });
  return response.data;
}

export async function getModerationLog(caseId: number) {
  const response = await api.get<ModerationLogEntry[]>(
    `/moderation/cases/${caseId}/log`,
  );
  return response.data;
}

export type ModerationAction = 'dismiss' | 'hide' | 'remove' | 'restore';

export async function moderationAction(
  caseId: number,
  action: ModerationAction,
  reason?: string,
) {
  const response = await api.post<ModerationCase>(
    `/moderation/cases/${caseId}/${action}`,
    { reason },
  );
  return response.data;
}
