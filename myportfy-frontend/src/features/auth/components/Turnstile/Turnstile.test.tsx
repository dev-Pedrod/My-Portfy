import { act, render, screen, waitFor } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ThemeModeProvider,
  useThemeMode,
} from '../../../../shared/ui/styles/theme-mode';
import { renderWithProviders } from '../../../../test/render';
import { useAuthConfig } from '../../hooks/useAuthConfig';
import {
  TURNSTILE_TEST_WIDGET_TOKEN,
  Turnstile,
  TurnstileConfigLoadError,
  useCaptchaChallenge,
  type TurnstileHandle,
} from '.';

vi.mock('../../hooks/useAuthConfig', () => ({
  useAuthConfig: vi.fn(),
}));

const useAuthConfigMock = vi.mocked(useAuthConfig);

function mockAuthConfig(partial: Partial<ReturnType<typeof useAuthConfig>>) {
  useAuthConfigMock.mockReturnValue({
    data: undefined,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
    ...partial,
  } as ReturnType<typeof useAuthConfig>);
}

function ChallengeProbe() {
  return <p>{useCaptchaChallenge()}</p>;
}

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
    // O componente lê o config para o modo de teste (#1231): o
    // padrão de cada teste é o config ausente (widget real).
    mockAuthConfig({});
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

  it('modo de teste do servidor emite o token local, sem widget nem script (#1231)', async () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key-de-teste');
    mockAuthConfig({
      data: { captchaRequired: true, captchaTestWidget: true },
    });
    const onTokenChange = vi.fn();
    const { container } = renderWithProviders(
      <Turnstile onTokenChange={onTokenChange} />,
    );

    await waitFor(() =>
      expect(onTokenChange).toHaveBeenCalledWith(TURNSTILE_TEST_WIDGET_TOKEN),
    );
    expect(renderMock).not.toHaveBeenCalled();
    expect(
      document.head.querySelector('script[src*="challenges.cloudflare.com"]'),
    ).toBeNull();
    expect(container).toBeEmptyDOMElement();
  });

  it('reset no modo de teste devolve um token fresco local (#1231)', async () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key-de-teste');
    mockAuthConfig({
      data: { captchaRequired: true, captchaTestWidget: true },
    });
    const onTokenChange = vi.fn();
    const ref = createRef<TurnstileHandle>();
    renderWithProviders(<Turnstile ref={ref} onTokenChange={onTokenChange} />);

    await waitFor(() =>
      expect(onTokenChange).toHaveBeenCalledWith(TURNSTILE_TEST_WIDGET_TOKEN),
    );
    onTokenChange.mockClear();
    act(() => ref.current?.reset());

    expect(onTokenChange).toHaveBeenCalledWith(null);
    expect(onTokenChange).toHaveBeenLastCalledWith(TURNSTILE_TEST_WIDGET_TOKEN);
    expect(resetMock).not.toHaveBeenCalled();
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

describe('estado do desafio com a consulta da configuração (#961)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('erro persistente sem resposta vira unavailable, não "carregando" eterno', () => {
    mockAuthConfig({ data: undefined, isError: true });
    renderWithProviders(<ChallengeProbe />);

    expect(screen.getByText('unavailable')).toBeInTheDocument();
  });

  it('enquanto a consulta não respondeu, sem site key o estado é disabled', () => {
    mockAuthConfig({ data: undefined, isError: false });
    renderWithProviders(<ChallengeProbe />);

    expect(screen.getByText('disabled')).toBeInTheDocument();
  });

  it('enquanto a consulta não respondeu, com site key o estado é enabled', () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key-de-teste');
    mockAuthConfig({ data: undefined, isError: false });
    renderWithProviders(<ChallengeProbe />);

    expect(screen.getByText('enabled')).toBeInTheDocument();
  });

  it('resposta em cache continua valendo mesmo com a reconsulta em erro', () => {
    mockAuthConfig({
      data: { captchaRequired: true, captchaTestWidget: false },
      isError: true,
    });
    renderWithProviders(<ChallengeProbe />);

    expect(screen.getByText('misconfigured')).toBeInTheDocument();
  });

  it('o erro de carregamento tem texto próprio e oferece a reconsulta', () => {
    renderWithProviders(<TurnstileConfigLoadError />);

    expect(screen.getByRole('alert')).toHaveTextContent(
      /não foi possível carregar a configuração/i,
    );
    expect(
      screen.queryByText(/está ativa no servidor/i),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Tentar novamente' }),
    ).toBeEnabled();
  });
});
