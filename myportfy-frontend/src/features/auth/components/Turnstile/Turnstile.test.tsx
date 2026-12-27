import { act, render, screen, waitFor } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ThemeModeProvider,
  useThemeMode,
} from '../../../../shared/ui/styles/theme-mode';
import { renderWithProviders } from '../../../../test/render';
import { Turnstile, type TurnstileHandle } from '.';

type RenderOptions = {
  sitekey: string;
  theme: string;
  callback: (token: string) => void;
  'expired-callback': () => void;
  'error-callback': () => void;
};

const renderMock = vi.fn<
  (container: HTMLElement, options: RenderOptions) => string
>(() => 'widget-1');
const resetMock = vi.fn<(widgetId: string) => void>();
const removeMock = vi.fn<(widgetId: string) => void>();

function lastRenderOptions(): RenderOptions {
  return renderMock.mock.calls.at(-1)![1];
}

describe('Turnstile (#880)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    window.turnstile = {
      render: renderMock,
      reset: resetMock,
      remove: removeMock,
    };
  });

  afterEach(() => {
    delete window.turnstile;
    vi.unstubAllEnvs();
  });

  it('sem site key no ambiente, não renderiza nada', () => {
    const { container } = renderWithProviders(
      <Turnstile onTokenChange={vi.fn()} />,
    );

    expect(container).toBeEmptyDOMElement();
    expect(renderMock).not.toHaveBeenCalled();
  });

  it('renderiza o widget em modo gerenciado, tema claro, e entrega o token', async () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key-de-teste');
    const onTokenChange = vi.fn();
    renderWithProviders(<Turnstile onTokenChange={onTokenChange} />);

    await waitFor(() => expect(renderMock).toHaveBeenCalled());
    expect(lastRenderOptions().sitekey).toBe('site-key-de-teste');
    expect(lastRenderOptions().theme).toBe('light');

    act(() => lastRenderOptions().callback('token-abc'));
    expect(onTokenChange).toHaveBeenCalledWith('token-abc');
  });

  it('token expirado limpa o token e reseta o widget', async () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key-de-teste');
    const onTokenChange = vi.fn();
    renderWithProviders(<Turnstile onTokenChange={onTokenChange} />);

    await waitFor(() => expect(renderMock).toHaveBeenCalled());
    act(() => lastRenderOptions().callback('token-abc'));
    act(() => lastRenderOptions()['expired-callback']());

    expect(onTokenChange).toHaveBeenLastCalledWith(null);
    expect(resetMock).toHaveBeenCalledWith('widget-1');
  });

  it('reset pelo formulário pede um token novo ao widget', async () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key-de-teste');
    const onTokenChange = vi.fn();
    const ref = createRef<TurnstileHandle>();
    renderWithProviders(<Turnstile ref={ref} onTokenChange={onTokenChange} />);

    await waitFor(() => expect(renderMock).toHaveBeenCalled());
    act(() => ref.current?.reset());

    expect(onTokenChange).toHaveBeenCalledWith(null);
    expect(resetMock).toHaveBeenCalledWith('widget-1');
  });

  it('no tema escuro do app, renderiza o widget com theme dark (#909)', async () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key-de-teste');
    window.localStorage.setItem('myportfy:theme-mode', 'dark');
    render(
      <ThemeModeProvider>
        <Turnstile onTokenChange={vi.fn()} />
      </ThemeModeProvider>,
    );

    await waitFor(() => expect(renderMock).toHaveBeenCalled());
    expect(lastRenderOptions().theme).toBe('dark');
  });

  it('trocar o tema remove o widget, descarta o token e renderiza no tema novo (#909)', async () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key-de-teste');
    const onTokenChange = vi.fn();
    const SwitchToDark = () => {
      const { setMode } = useThemeMode();
      return (
        <button type="button" onClick={() => setMode('dark')}>
          escuro
        </button>
      );
    };
    render(
      <ThemeModeProvider>
        <SwitchToDark />
        <Turnstile onTokenChange={onTokenChange} />
      </ThemeModeProvider>,
    );

    await waitFor(() => expect(renderMock).toHaveBeenCalledTimes(1));
    expect(lastRenderOptions().theme).toBe('light');
    act(() => lastRenderOptions().callback('token-abc'));
    expect(onTokenChange).toHaveBeenLastCalledWith('token-abc');

    act(() => screen.getByText('escuro').click());

    await waitFor(() => expect(renderMock).toHaveBeenCalledTimes(2));
    expect(lastRenderOptions().theme).toBe('dark');
    expect(removeMock).toHaveBeenCalledWith('widget-1');
    expect(onTokenChange).toHaveBeenLastCalledWith(null);
    // O descarte do token vem antes do render no tema novo.
    const discardOrder = onTokenChange.mock.invocationCallOrder.at(-1)!;
    const secondRenderOrder = renderMock.mock.invocationCallOrder.at(-1)!;
    expect(discardOrder).toBeLessThan(secondRenderOrder);
  });

  it('falha ao carregar o script vira erro inline', async () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key-de-teste');
    delete window.turnstile;
    renderWithProviders(<Turnstile onTokenChange={vi.fn()} />);

    const script = document.head.querySelector(
      'script[src*="challenges.cloudflare.com"]',
    );
    expect(script).not.toBeNull();
    act(() => script!.dispatchEvent(new Event('error')));

    expect(
      await screen.findByText(/não foi possível carregar a confirmação/i),
    ).toBeInTheDocument();
  });
});
