import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../../test/render';
import { Dropdown } from '.';

describe('Dropdown do usuário', () => {
  it('Perfil e Configurações apontam para as páginas reais', () => {
    renderWithProviders(
      <Dropdown toggle={vi.fn()} isOpen logout={vi.fn()} username="joao" />,
    );

    expect(screen.getByRole('menuitem', { name: /perfil/i })).toHaveAttribute(
      'href',
      '/u/joao?aba=editar',
    );
    expect(
      screen.getByRole('menuitem', { name: /configurações/i }),
    ).toHaveAttribute('href', '/u/joao?aba=configuracoes');
    expect(
      screen.getByRole('menuitem', { name: /portfólio/i }),
    ).toHaveAttribute('href', '/p/joao');
  });

  it('Sair é botão de ação, sem href morto, e chama logout', async () => {
    const logout = vi.fn();
    renderWithProviders(
      <Dropdown toggle={vi.fn()} isOpen logout={logout} username="joao" />,
    );

    const sair = screen.getByRole('menuitem', { name: /sair/i });
    expect(sair.tagName).toBe('BUTTON');
    expect(sair).not.toHaveAttribute('href');

    await userEvent.click(sair);
    expect(logout).toHaveBeenCalledTimes(1);
  });
});
