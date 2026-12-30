import { vi } from 'vitest';

import { type AuthState } from '../../../auth/store';
import { ToastProvider } from '../../../../shared/ui/toast';
import { renderWithProviders, seedAuth } from '../../../../test/render';
import { PostModal } from '.';

export const authValue: AuthState = {
  user: { username: 'bot-alfa' } as AuthState['user'],
  authenticated: true,
  loading: false,
  login: vi.fn(async () => undefined),
  logout: vi.fn(async () => undefined),
  setUser: vi.fn(),
  restore: vi.fn(),
};

function renderModal(toggle = vi.fn()) {
  return renderWithProviders(
    <>
      {seedAuth(authValue)}
      <ToastProvider>
        <PostModal toggle={toggle} />
      </ToastProvider>
    </>,
    '/feed',
  );
}

export { renderModal };

export function apiError(status: number, message: string) {
  return { isAxiosError: true, response: { status, data: { message } } };
}
