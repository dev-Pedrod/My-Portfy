import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../../../test/render';
import { AuthLayout } from '.';

vi.mock('../../../../routes/layout/Navbar', () => ({
  Navbar: ({ showSidebar }: { showSidebar?: () => void }) => (
    <nav aria-label="Navegação principal">
      <button type="button" onClick={showSidebar}>
        Abrir menu
      </button>
    </nav>
  ),
}));

vi.mock('../../../../routes/layout/Sidebar', () => ({
  Sidebar: ({ isOpen, toggle }: { isOpen: boolean; toggle: () => void }) => (
    <div data-testid="sidebar" data-open={String(isOpen)}>
      <button type="button" onClick={toggle}>
        Fechar menu
      </button>
    </div>
  ),
}));

describe('AuthLayout', () => {
  // Regressão da #1077: o layout ligava a Navbar sem o drawer, e o
  // "Abrir menu" do celular nas telas de login/cadastro era morto.
  it('abrir menu da navbar abre o drawer e o fechar do drawer fecha', () => {
    renderWithProviders(
      <AuthLayout
        illustration="ilustracao.svg"
        illustrationAlt=""
        welcomeTitle="Bem-vindo"
        welcomeText="Texto de boas-vindas"
      >
        <p>Formulário</p>
      </AuthLayout>,
    );
    const sidebar = screen.getByTestId('sidebar');
    expect(sidebar.getAttribute('data-open')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: 'Abrir menu' }));
    expect(sidebar.getAttribute('data-open')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Fechar menu' }));
    expect(sidebar.getAttribute('data-open')).toBe('false');
  });
});
