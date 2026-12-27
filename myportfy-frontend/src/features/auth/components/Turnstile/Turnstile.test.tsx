import { act, screen, waitFor } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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
