import { AxiosError } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { api } from '../../../shared/api/client';
import { reactToPost } from './interactions';

vi.mock('../../../shared/api/client', () => ({
  api: { put: vi.fn(), delete: vi.fn(), get: vi.fn(), post: vi.fn() },
}));

function httpError(status: number) {
  const error = new AxiosError('falha');
  error.response = { status } as AxiosError['response'];
  return error;
}

describe('reactToPost', () => {
  beforeEach(() => vi.clearAllMocks());

  // Regressão da #221 — coberto por este teste (auditoria #734).
  it('tenta de novo uma vez em falha transitória do servidor', async () => {
    vi.useFakeTimers();
    vi.mocked(api.put)
      .mockRejectedValueOnce(httpError(503))
      .mockResolvedValueOnce({
        data: {
          postPublicId: 'post-7',
          reactionCount: 1,
          reactedByMe: true,
          type: 'LIKE',
        },
      });

    const promise = reactToPost('post-7', 'LIKE');
    await vi.advanceTimersByTimeAsync(800);

    await expect(promise).resolves.toMatchObject({ reactionCount: 1 });
    expect(api.put).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });

  it('não tenta de novo em erro de permissão', async () => {
    vi.mocked(api.put).mockRejectedValue(httpError(403));

    await expect(reactToPost('post-7', 'LIKE')).rejects.toMatchObject({
      response: { status: 403 },
    });
    expect(api.put).toHaveBeenCalledTimes(1);
  });
});
