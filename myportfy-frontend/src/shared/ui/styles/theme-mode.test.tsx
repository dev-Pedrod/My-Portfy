import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeModeProvider, useThemeMode } from './theme-mode';

const STORAGE_KEY = 'myportfy:theme-mode';

type MediaStub = {
  matches: boolean;
  listeners: Set<(event: MediaQueryListEvent) => void>;
  setMatches: (matches: boolean) => void;
};

function stubMatchMedia(initialDark: boolean): MediaStub {
  const stub: MediaStub = {
    matches: initialDark,
    listeners: new Set(),
    setMatches(matches: boolean) {
      stub.matches = matches;
      const event = { matches } as MediaQueryListEvent;
      stub.listeners.forEach((listener) => listener(event));
    },
  };
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      media: query,
      matches: stub.matches,
      addEventListener: (
        _type: string,
        listener: (event: MediaQueryListEvent) => void,
      ) => stub.listeners.add(listener),
      removeEventListener: (
        _type: string,
        listener: (event: MediaQueryListEvent) => void,
      ) => stub.listeners.delete(listener),
    })),
  );
  return stub;
}

const Probe = () => {
  const { mode, resolved, setMode } = useThemeMode();
  return (
    <div>
      <span data-testid="mode">{mode}</span>
      <span data-testid="resolved">{resolved}</span>
      <button type="button" onClick={() => setMode('dark')}>
        escuro
      </button>
      <button type="button" onClick={() => setMode('system')}>
        sistema
      </button>
    </div>
  );
};

function renderProvider() {
  return render(
    <ThemeModeProvider>
      <Probe />
    </ThemeModeProvider>,
  );
}

describe('ThemeModeProvider', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('primeiro acesso é claro, mesmo com o sistema em escuro', () => {
    stubMatchMedia(true);
    renderProvider();

    expect(screen.getByTestId('mode')).toHaveTextContent('light');
    expect(screen.getByTestId('resolved')).toHaveTextContent('light');
    expect(document.documentElement.style.colorScheme).toBe('light');
  });

  it('modo salvo como escuro resolve escuro de imediato', () => {
    stubMatchMedia(false);
    window.localStorage.setItem(STORAGE_KEY, 'dark');
    renderProvider();

    expect(screen.getByTestId('mode')).toHaveTextContent('dark');
    expect(screen.getByTestId('resolved')).toHaveTextContent('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
  });

  it('valor salvo inválido cai para o claro', () => {
    stubMatchMedia(true);
    window.localStorage.setItem(STORAGE_KEY, 'neon');
    renderProvider();

    expect(screen.getByTestId('mode')).toHaveTextContent('light');
    expect(screen.getByTestId('resolved')).toHaveTextContent('light');
  });

  it('sistema acompanha o prefers-color-scheme ao vivo', () => {
    const media = stubMatchMedia(false);
    window.localStorage.setItem(STORAGE_KEY, 'system');
    renderProvider();

    expect(screen.getByTestId('resolved')).toHaveTextContent('light');

    act(() => media.setMatches(true));
    expect(screen.getByTestId('resolved')).toHaveTextContent('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');

    act(() => media.setMatches(false));
    expect(screen.getByTestId('resolved')).toHaveTextContent('light');
  });

  it('trocar o modo persiste no aparelho', () => {
    stubMatchMedia(false);
    renderProvider();

    act(() => screen.getByText('escuro').click());
    expect(screen.getByTestId('mode')).toHaveTextContent('dark');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('dark');

    act(() => screen.getByText('sistema').click());
    expect(screen.getByTestId('mode')).toHaveTextContent('system');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('system');
  });

  it('sem matchMedia, sistema resolve para o claro', () => {
    window.localStorage.setItem(STORAGE_KEY, 'system');
    renderProvider();

    expect(screen.getByTestId('resolved')).toHaveTextContent('light');
  });
});
