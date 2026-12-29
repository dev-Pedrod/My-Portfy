import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders, seedAuth } from '../../../test/render';
import { Sidebar } from '.';

const authState = {
  user: {
    publicId: 'user-1',
    username: 'maria',
    fullName: 'Maria Silva',
  } as never,
  authenticated: true,
  loading: false,
  login: vi.fn(async () => undefined),
  logout: vi.fn(async () => undefined),
  setUser: vi.fn(),
  restore: vi.fn(),
};

// O drawer é mobile-only (display: none acima de 768px) e o jsdom
// aplica a media query sobre a largura padrão da janela, então as
// consultas são estruturais (DOM), não por papel acessível — o
// comportamento visual fica para a camada E2E.
describe('Sidebar (drawer mobile)', () => {
  // Regressão da #155 (auditoria #734): o menu hambúrguer virou um
  // drawer de verdade — perfil no topo, itens grandes com ícone e
  // texto, fecha no X, no fundo e com Esc. (O arrasto/swipe fica na
  // camada E2E: o jsdom não simula o gesto com fidelidade.)
  it('aberto mostra perfil no topo e itens com texto; X, fundo e Esc chamam o toggle', () => {
    seedAuth(authState);
    const toggle = vi.fn();
    const { container } = renderWithProviders(
      <Sidebar isOpen toggle={toggle} />,
    );

    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog).toBeTruthy();
    expect(dialog?.getAttribute('aria-label')).toBe('Menu');
    expect(screen.getByText('Maria Silva')).toBeTruthy();
    expect(screen.getByText('@maria')).toBeTruthy();
    const labels = [...dialog!.querySelectorAll('a')].map((a) =>
      a.textContent?.trim(),
    );
    for (const label of [
      'Início',
      'Comunidade',
      'Templates',
      'Meu portfólio',
      'Perfil',
      'Salvos',
      'Configurações',
    ]) {
      expect(labels).toContain(label);
    }

    fireEvent.click(screen.getByLabelText('Fechar menu'));
    expect(toggle).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(toggle).toHaveBeenCalledTimes(2);

    const backdrop = dialog?.previousElementSibling;
    expect(backdrop).toBeTruthy();
    fireEvent.click(backdrop as Element);
    expect(toggle).toHaveBeenCalledTimes(3);
  });

  // Regressão da #1069: Perfil e Configurações vão direto para a
  // aba do próprio perfil, sem passar por /profile e /settings —
  // o desvio pelo redirecionamento desmontava a página atual e a
  // rolagem se perdia no caminho.
  it('Perfil e Configurações apontam direto para a aba do perfil', () => {
    seedAuth(authState);
    const { container } = renderWithProviders(
      <Sidebar isOpen toggle={vi.fn()} />,
    );
    const dialog = container.querySelector('[role="dialog"]');
    const hrefByLabel = new Map(
      [...dialog!.querySelectorAll('a')].map((a) => [
        a.textContent?.trim(),
        a.getAttribute('href'),
      ]),
    );
    expect(hrefByLabel.get('Perfil')).toBe('/u/maria?aba=editar');
    expect(hrefByLabel.get('Configurações')).toBe('/u/maria?aba=configuracoes');
  });

  it('fechado não renderiza o drawer', () => {
    seedAuth(authState);
    const { container } = renderWithProviders(
      <Sidebar isOpen={false} toggle={vi.fn()} />,
    );
    expect(container.querySelector('[role="dialog"]')).toBeNull();
  });
});
