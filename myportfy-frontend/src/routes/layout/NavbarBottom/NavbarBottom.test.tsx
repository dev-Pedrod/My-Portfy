import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from 'styled-components';
import { describe, expect, it, vi } from 'vitest';

import { theme } from '../../../shared/ui/styles/theme';
import { NavbarBottom } from '.';

vi.mock('../../../features/auth/hooks/useAuth', () => ({
  useAuth: () => ({
    user: { username: 'joao', fullName: 'João Pedro' },
    logout: vi.fn(),
  }),
}));

vi.mock('../../../features/notifications/components/NotificationBell', () => ({
  NotificationBell: () => <button type="button">Sino</button>,
}));

function renderBar(path: string, onNewPost?: () => void) {
  return render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={[path]}>
        <NavbarBottom onNewPost={onNewPost} />
      </MemoryRouter>
    </ThemeProvider>,
  );
}

describe('NavbarBottom', () => {
  it('mostra Comunidade, Portfólio, criar, Avisos e Perfil', () => {
    renderBar('/feed');
    expect(
      screen.getByRole('link', { name: /comunidade/i, hidden: true }),
    ).toHaveAttribute('href', '/feed');
    expect(
      screen.getByRole('link', { name: /portfólio/i, hidden: true }),
    ).toHaveAttribute('href', '/joao');
    expect(
      screen.getByRole('button', { name: /nova publicação/i, hidden: true }),
    ).toBeInTheDocument();
    expect(screen.getByText('Avisos')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /perfil/i, hidden: true }),
    ).toHaveAttribute('href', '/u/joao');
  });

  it('com onNewPost, o botão central chama o composer da página', async () => {
    const onNewPost = vi.fn();
    const { default: userEvent } = await import('@testing-library/user-event');
    renderBar('/busca', onNewPost);
    await userEvent
      .setup()
      .click(
        screen.getByRole('button', { name: /nova publicação/i, hidden: true }),
      );
    expect(onNewPost).toHaveBeenCalledTimes(1);
  });

  it('some quando um diálogo está aberto', () => {
    renderBar('/feed');
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    document.body.appendChild(dialog);
    return new Promise<void>((resolve) => {
      setTimeout(() => {
        expect(
          screen.queryByRole('link', { name: /comunidade/i }),
        ).not.toBeInTheDocument();
        dialog.remove();
        resolve();
      }, 50);
    });
  });
});
