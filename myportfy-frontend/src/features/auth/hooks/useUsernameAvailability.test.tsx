import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { checkUsernameAvailability } from '../api/auth';
import { useUsernameAvailability } from './useUsernameAvailability';

vi.mock('../api/auth', () => ({
  checkUsernameAvailability: vi.fn(async (username: string) => ({
    username: username.toLowerCase(),
    available: true,
  })),
}));

const availabilityMock = vi.mocked(checkUsernameAvailability);

describe('useUsernameAvailability', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // Fronteira do mínimo de 3 caracteres (#944): nome de 2 caracteres
  // é formato inválido — fica idle e NÃO consulta o endpoint.
  it('nome de 2 caracteres não consulta a disponibilidade (#944)', async () => {
    const { result } = renderHook(() => useUsernameAvailability('ab'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_000);
    });
    expect(result.current).toBe('idle');
    expect(availabilityMock).not.toHaveBeenCalled();
  });

  it('nome de 3 caracteres consulta e responde livre (#944)', async () => {
    const { result } = renderHook(() => useUsernameAvailability('abc'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_000);
    });
    expect(availabilityMock).toHaveBeenCalledWith('abc');
    expect(result.current).toBe('available');
  });
});
