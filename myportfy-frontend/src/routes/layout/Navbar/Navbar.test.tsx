import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from 'styled-components';
import { describe, expect, it, vi } from 'vitest';

import { theme } from '../../../shared/ui/styles/theme';
import logoMRaw from '../../../assets/images/logo-m.svg?raw';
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

const navigateMock = vi.fn();
vi.mock('react-router-dom', async (importOriginal) => {
  const original = await importOriginal<typeof import('react-router-dom')>();
  return { ...original, useNavigate: () => navigateMock };
});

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
    // Sem onNewPost (só o feed passa a prop), o item Publicar não
    // aparece — mesmo comportamento da pílula antiga (#558).
    expect(
      screen.queryByRole('button', { name: /nova publicação/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Publicar' }),
    ).not.toBeInTheDocument();
  });

  it('no feed, marca Comunidade como página atual e mostra o item Publicar', () => {
    renderNavbar('/feed', vi.fn());
    expect(screen.getByRole('link', { name: 'Comunidade' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    // Publicar é item de menu (ícone + rótulo), sem a pílula antiga
    // de "Nova publicação" (#558).
    expect(
      screen.getByRole('button', { name: 'Publicar' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /nova publicação/i }),
    ).not.toBeInTheDocument();
  });

  it('clicar em Publicar chama o onNewPost da página (#558)', async () => {
    const onNewPost = vi.fn();
    const { default: userEvent } = await import('@testing-library/user-event');
    renderNavbar('/feed', onNewPost);
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Publicar' }));
    expect(onNewPost).toHaveBeenCalledTimes(1);
  });

  it('marca traz a logo completa e o "M" do celular (#543, #671)', () => {
    const { container } = renderNavbar('/feed');
    const brand = screen.getByRole('link', {
      name: /myportfy: comunidade/i,
    });
    const images = brand.querySelectorAll('img');
    expect(images).toHaveLength(2);
    const sources = Array.from(images).map((img) => img.getAttribute('src'));
    expect(sources.some((src) => src?.includes('logo.svg'))).toBe(true);
    // O logo-m.svg regenerado só com o "M" ficou abaixo do limite de
    // inline do Vite e pode virar data URI no lugar da URL do arquivo.
    expect(
      sources.some(
        (src) =>
          src?.includes('logo-m.svg') || src?.startsWith('data:image/svg+xml'),
      ),
    ).toBe(true);
    expect(container.querySelector('img.brand-mark')).not.toBeNull();
  });

  it('logo-m.svg só tem os caminhos do "M", sem nada do "Y" (#671)', () => {
    // A ponta que vazava era o subpath da cópia branca do "Y" que
    // começa em x=42.4841; o corpo do "Y" começa em x=61.8841. Nenhum
    // dos dois pode existir no arquivo da marca do celular.
    expect(logoMRaw).not.toContain('42.4841');
    expect(logoMRaw).not.toContain('61.8841');
    expect(logoMRaw).toContain('viewBox="-6 -6 50.5 39"');
  });

  // Regressão da #1077: página sem drawer ligado não mostra o
  // botão "Abrir menu" (ele era um botão morto nessas páginas).
  // A consulta é no DOM: o botão é display:none fora do celular e
  // o jsdom não aplica a media query, então ele nunca é "visível"
  // para as consultas por papel.
  it('sem showSidebar, o botão Abrir menu não renderiza', () => {
    const { container } = render(
      <ThemeProvider theme={theme}>
        <MemoryRouter initialEntries={['/signin']}>
          <Navbar toggle={vi.fn()} isOpen={false} />
        </MemoryRouter>
      </ThemeProvider>,
    );
    expect(
      container.querySelector('button[aria-label="Abrir menu"]'),
    ).toBeNull();
  });

  it('com showSidebar, o botão Abrir menu renderiza', () => {
    const { container } = renderNavbar('/');
    expect(
      container.querySelector('button[aria-label="Abrir menu"]'),
    ).not.toBeNull();
  });

  it('logo leva à Comunidade e a busca aparece também deslogado (#367)', () => {
    renderNavbar('/');
    expect(
      screen.getByRole('link', { name: /myportfy: comunidade/i }),
    ).toHaveAttribute('href', '/feed');
    expect(
      screen.getByRole('searchbox', {
        name: /buscar usuários, postagens e portfólios/i,
      }),
    ).toBeInTheDocument();
  });

  // #1160: a lupa da navbar virou botão na ponta direita do campo
  // e o placeholder é a frase completa também no desktop (antes o
  // texto visível era a versão abreviada com "..." embutido).
  // Clicar na lupa envia a busca como o Enter.
  it('botão de lupa da navbar envia a busca com o termo digitado (#1160)', async () => {
    navigateMock.mockClear();
    const { default: userEvent } = await import('@testing-library/user-event');
    const user = userEvent.setup();
    renderNavbar('/');
    const input = screen.getByRole('searchbox', {
      name: /buscar usuários, postagens e portfólios/i,
    });
    expect(input).toHaveAttribute(
      'placeholder',
      'Buscar usuários, postagens e portfólios',
    );
    await user.type(input, 'react');
    await user.click(screen.getByRole('button', { name: 'Buscar' }));
    expect(navigateMock).toHaveBeenCalledWith('/busca?q=react');
  });
});
