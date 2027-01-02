import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../../../test/render';
import {
  getModerationLog,
  getModerationQueue,
  moderationAction,
} from '../../api/moderation';
import type { ModerationCase } from '../../types';
import { ModerationPage } from '.';

vi.mock('../../../../routes/layout/Navbar', () => ({
  Navbar: ({
    toggle,
    isOpen,
    showSidebar,
  }: {
    toggle?: () => void;
    isOpen?: boolean;
    showSidebar?: () => void;
  }) => (
    <nav aria-label="Navegação principal">
      <button type="button" onClick={showSidebar}>
        Abrir menu
      </button>
      <button type="button" onClick={toggle}>
        Perfil
      </button>
      <span data-testid="dropdown" data-open={String(Boolean(isOpen))} />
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

vi.mock('../../api/moderation', () => ({
  getModerationQueue: vi.fn(),
  getModerationLog: vi.fn(),
  moderationAction: vi.fn(),
}));

describe('ModerationPage', () => {
  // Regressão da #438 (auditoria #734): a Navbar renderizava dentro
  // do contêiner estreito da página e saía espremida/cortada; ela é
  // irmã do <main> da página, nunca filha dele.
  it('navbar fora do main da página', async () => {
    vi.mocked(getModerationQueue).mockResolvedValue({
      items: [],
      nextCursor: null,
    } as never);
    const { container } = renderWithProviders(<ModerationPage />);
    expect(
      await screen.findByRole('heading', { name: 'Moderação' }),
    ).toBeTruthy();
    const nav = screen.getByRole('navigation', {
      name: 'Navegação principal',
    });
    const main = container.querySelector('main');
    expect(main).toBeTruthy();
    expect(main?.contains(nav)).toBe(false);
  });

  // Regressão da #1077: a página liga o drawer da casca; sem o showSidebar e a Sidebar
  // montada, o "Abrir menu" do celular era um botão morto aqui.
  it('abrir menu da navbar abre o drawer e o fechar do drawer fecha', async () => {
    vi.mocked(getModerationQueue).mockResolvedValue({
      items: [],
      nextCursor: null,
    } as never);
    renderWithProviders(<ModerationPage />);
    expect(
      await screen.findByRole('heading', { name: 'Moderação' }),
    ).toBeTruthy();
    const sidebar = screen.getByTestId('sidebar');
    expect(sidebar.getAttribute('data-open')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: 'Abrir menu' }));
    expect(sidebar.getAttribute('data-open')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Fechar menu' }));
    expect(sidebar.getAttribute('data-open')).toBe('false');
  });

  // Regressão da #1117: a fila endereça o caso e o alvo pelos
  // publicIds — o cabeçalho mostra o targetPublicId e as ações e o
  // histórico chamam a API com o publicId do caso, nunca com um
  // número sequencial.
  it('caso é exibido e operado pelo publicId', async () => {
    const caso: ModerationCase = {
      publicId: '11111111-1111-1111-1111-111111111111',
      targetType: 'POST',
      targetPublicId: '22222222-2222-2222-2222-222222222222',
      targetAuthorUsername: 'autor',
      riskScore: 42.5,
      scoreComponents: null,
      distinctReporters: 2,
      mostCommonReason: 'SPAM',
      snapshot: 'conteúdo denunciado',
      firstReportedAt: new Date().toISOString(),
      slaOverdue: false,
      autoHiddenAt: null,
      shadowWouldHide: false,
      targetHidden: false,
    };
    vi.mocked(getModerationQueue).mockImplementation(
      async (_cursor?: string, hidden = false) =>
        ({
          items: hidden ? [] : [caso],
          nextCursor: null,
        }) as never,
    );
    vi.mocked(getModerationLog).mockResolvedValue([
      {
        action: 'HIDE',
        reason: 'grave',
        createdAt: new Date().toISOString(),
      },
    ] as never);
    vi.mocked(moderationAction).mockResolvedValue(undefined as never);
    renderWithProviders(<ModerationPage />);

    expect(
      await screen.findByText(/22222222-2222-2222-2222-222222222222/),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Descartar' }));
    await waitFor(() =>
      expect(moderationAction).toHaveBeenCalledWith(
        '11111111-1111-1111-1111-111111111111',
        'dismiss',
      ),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Histórico' }));
    await waitFor(() =>
      expect(getModerationLog).toHaveBeenCalledWith(
        '11111111-1111-1111-1111-111111111111',
      ),
    );
    expect(await screen.findByText(/HIDE/)).toBeTruthy();
  });

  // Regressão da #1077: a página também não ligava o menu do
  // perfil (toggle/isOpen); sem eles, clicar no avatar não abria
  // o menu em Moderação (nem no desktop), descoberto ao vivo.
  it('clicar no perfil abre e fecha o menu do perfil', async () => {
    vi.mocked(getModerationQueue).mockResolvedValue({
      items: [],
      nextCursor: null,
    } as never);
    renderWithProviders(<ModerationPage />);
    expect(
      await screen.findByRole('heading', { name: 'Moderação' }),
    ).toBeTruthy();
    const dropdown = screen.getByTestId('dropdown');
    expect(dropdown.getAttribute('data-open')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: 'Perfil' }));
    expect(dropdown.getAttribute('data-open')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Perfil' }));
    expect(dropdown.getAttribute('data-open')).toBe('false');
  });
});
