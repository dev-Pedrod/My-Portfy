import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '../../../../shared/ui/toast';
import { ThemeModeProvider } from '../../../../shared/ui/styles/theme-mode';
import { useAuthStore } from '../../../auth';
import { GenericTemplate } from '.';
import { mockedGetByUsername, portfolio } from './GenericTemplate.test-utils';

vi.mock('../../api/portfolio', () => ({
  getMyPortfolio: vi.fn(),
  getMyPosts: vi.fn(),
  getMyPresets: vi.fn(async () => []),
  createMyPreset: vi.fn(),
  deleteMyPreset: vi.fn(),
  getPortfolioByUsername: vi.fn(),
  registerPortfolioView: vi.fn(async () => undefined),
  saveMyPortfolio: vi.fn(),
  uploadPortfolioCardImage: vi.fn(),
  uploadPortfolioLogo: vi.fn(),
  uploadPortfolioPhoto: vi.fn(),
}));

/** Renderiza a página pública com o modo gravado no aparelho. */
function renderPublicWithStoredMode(mode: 'light' | 'dark') {
  window.localStorage.setItem('myportfy:theme-mode', mode);
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/p/maria']}>
        <ThemeModeProvider>
          <ToastProvider>
            <Routes>
              <Route path="/p/:username" element={<GenericTemplate />} />
            </Routes>
          </ToastProvider>
        </ThemeModeProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const artSrcs = (container: HTMLElement) => ({
  hero: screen.getByAltText('Ilustração do portfólio').getAttribute('src'),
  projects: [...container.querySelectorAll('#pf-projects img')].map((img) =>
    img.getAttribute('src'),
  ),
});

describe('GenericTemplate (público) — isolamento do tema do app (#936)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    useAuthStore.setState({ user: null, authenticated: false });
    mockedGetByUsername.mockResolvedValue(portfolio);
  });

  it('ilustrações de fallback são as mesmas no claro e no escuro', async () => {
    const light = renderPublicWithStoredMode('light');
    await screen.findByText('Maria Silva');
    const lightArt = artSrcs(light.container);
    light.unmount();

    const dark = renderPublicWithStoredMode('dark');
    await screen.findByText('Maria Silva');
    const darkArt = artSrcs(dark.container);

    // O conteúdo do portfólio é do usuário: o tema do app de quem
    // visita não troca a ilustração do hero nem a dos projetos.
    expect(darkArt.hero).toBe(lightArt.hero);
    expect(darkArt.hero).not.toContain('-dark');
    expect(darkArt.projects.length).toBeGreaterThan(0);
    expect(darkArt.projects).toEqual(lightArt.projects);
    for (const src of darkArt.projects) {
      expect(src).not.toContain('-dark');
    }
  });

  it('a sombra da foto do hero é a mesma no claro e no escuro', async () => {
    // O jsdom não resolve o filter computado; a prova é o CSS que
    // o styled-components gerou (mesmo padrão do EmojiPicker). A
    // sombra do hero é fixa (a do tema claro): o valor escuro do
    // token do app não pode aparecer no CSS da página pública.
    const generatedCss = () =>
      Array.from(document.querySelectorAll('style'))
        .map((style) => style.textContent ?? '')
        .join('')
        .replace(/\s+/g, '');
    const fixedDrop = 'drop-shadow(01.6rem2.4remrgba(16,21,34,0.18))';
    const darkDrop = 'drop-shadow(01.6rem2.4remrgba(0,0,0,0.45))';

    const light = renderPublicWithStoredMode('light');
    await screen.findByText('Maria Silva');
    const lightCss = generatedCss();
    light.unmount();

    const dark = renderPublicWithStoredMode('dark');
    await screen.findByText('Maria Silva');
    const darkCss = generatedCss();

    expect(lightCss).toContain(fixedDrop);
    expect(darkCss).toContain(fixedDrop);
    expect(darkCss).not.toContain(darkDrop);
  });
});
