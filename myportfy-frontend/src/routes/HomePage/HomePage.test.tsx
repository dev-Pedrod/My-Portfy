import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { type AuthState } from '../../features/auth/store';
import { renderWithProviders, seedAuth } from '../../test/render';
import { HomePage } from '.';

// Navbar/Sidebar/seções fora do escopo: dublês mínimos.
vi.mock('../layout/Navbar', () => ({
  Navbar: () => null,
}));

vi.mock('../layout/Sidebar', () => ({
  Sidebar: () => null,
}));

vi.mock('../../features/portfolio/components/TemplatesSection', () => ({
  TemplatesSection: () => null,
}));

vi.mock('../../shared/ui/Footer', () => ({
  Footer: () => null,
}));

const authValue: AuthState = {
  user: { publicId: 'user-1', username: 'maria' } as AuthState['user'],
  authenticated: true,
  loading: false,
  login: vi.fn(async () => undefined),
  logout: vi.fn(async () => undefined),
  setUser: vi.fn(),
  restore: vi.fn(),
};

describe('HomePage - botão Criar meu portfólio (#470)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('logado: o botão leva ao editor do próprio portfólio', () => {
    renderWithProviders(
      <>
        {seedAuth(authValue)}
        <HomePage />
      </>,
      '/',
    );

    expect(
      screen.getByRole('link', { name: /criar meu portfólio/i }),
    ).toHaveAttribute('href', '/editor');
  });

  it('anônimo: o botão leva ao cadastro', () => {
    renderWithProviders(
      <>
        {seedAuth({ ...authValue, user: null, authenticated: false })}
        <HomePage />
      </>,
      '/',
    );

    expect(
      screen.getByRole('link', { name: /criar meu portfólio/i }),
    ).toHaveAttribute('href', '/signup');
  });
});
