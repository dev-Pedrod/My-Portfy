import { api } from '../../../shared/api/client';
import type {
  ModerationCase,
  ModerationCasePage,
  ModerationLogEntry,
  MyReport,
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

/** Denúncias do próprio usuário (Configurações, #757). */
export async function listMyReports() {
  const response = await api.get<MyReport[]>('/reports/me');
  return response.data;
}

/** Retira a própria denúncia pelo publicId (#757). */
export async function withdrawReport(publicId: string): Promise<void> {
  await api.delete(`/reports/${publicId}`);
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

export async function getModerationLog(casePublicId: string) {
  const response = await api.get<ModerationLogEntry[]>(
    `/moderation/cases/${casePublicId}/log`,
  );
  return response.data;
}

export type ModerationAction = 'dismiss' | 'hide' | 'remove' | 'restore';

/** Ação aplicada responde 204 sem corpo (#926): a fila refaz a leitura. */
export async function moderationAction(
  casePublicId: string,
  action: ModerationAction,
  reason?: string,
): Promise<void> {
  await api.post(`/moderation/cases/${casePublicId}/${action}`, { reason });
}
