import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from 'styled-components';
import { describe, expect, it, vi } from 'vitest';

import { theme } from '../../../shared/ui/styles/theme';
import { Navbar } from '.';

vi.mock('../../../features/auth/hooks/useAuth', () => ({
  useAuth: () => ({
    user: { username: 'joao', fullName: 'João Pedro' },
    logout: vi.fn(),
  }),
}));

vi.mock('../../../features/notifications/components/NotificationBell', () => ({
  NotificationBell: () => <button type="button">Notificações</button>,
}));

function renderNavbar(path: string, onNewPost?: () => void) {
  return render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={[path]}>
        <Navbar
          toggle={vi.fn()}
          isOpen={false}
          showSidebar={vi.fn()}
          onNewPost={onNewPost}
        />
      </MemoryRouter>
    </ThemeProvider>,
  );
}

describe('Navbar', () => {
  it('fora do feed, Comunidade aparece uma vez só, sem botão verde duplicado', () => {
    renderNavbar('/');
    expect(screen.getAllByRole('link', { name: 'Comunidade' })).toHaveLength(1);
    expect(
      screen.queryByRole('button', { name: /nova publicação/i }),
    ).not.toBeInTheDocument();
  });

  it('no feed, marca Comunidade como página atual e mostra Nova publicação', () => {
    renderNavbar('/feed', vi.fn());
    expect(screen.getByRole('link', { name: 'Comunidade' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(
      screen.getByRole('button', { name: /nova publicação/i }),
    ).toBeInTheDocument();
  });

  it('logo leva à Comunidade e a busca aparece também deslogado (#367)', () => {
    renderNavbar('/');
    expect(
      screen.getByRole('link', { name: /myportfy — comunidade/i }),
    ).toHaveAttribute('href', '/feed');
    expect(
      screen.getByRole('searchbox', {
        name: /buscar usuários, postagens e portfólios/i,
      }),
    ).toBeInTheDocument();
  });
});
