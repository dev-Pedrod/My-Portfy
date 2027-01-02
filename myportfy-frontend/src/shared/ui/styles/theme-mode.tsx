import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { ThemeProvider } from 'styled-components';

import { darkTheme, theme } from './theme';

export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

const STORAGE_KEY = 'myportfy:theme-mode';

type ThemeModeContextValue = {
  mode: ThemeMode;
  resolved: ResolvedTheme;
  setMode: (mode: ThemeMode) => void;
};

const ThemeModeContext = createContext<ThemeModeContextValue>({
  mode: 'light',
  resolved: 'light',
  setMode: () => undefined,
});

export const useThemeMode = () => useContext(ThemeModeContext);

function readStoredMode(): ThemeMode {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return stored === 'dark' || stored === 'system' ? stored : 'light';
  } catch {
    return 'light';
  }
}

function systemPrefersDark(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  );
}

/**
 * Provedor do modo de aparência: guarda a escolha da pessoa
 * (claro/escuro/sistema) no aparelho e alimenta o ThemeProvider
 * do styled-components com a paleta resolvida. O padrão é claro;
 * "sistema" acompanha o prefers-color-scheme do dispositivo.
 */
export function ThemeModeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>(readStoredMode);
  const [systemDark, setSystemDark] = useState<boolean>(systemPrefersDark);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event: MediaQueryListEvent) =>
      setSystemDark(event.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  const resolvedForScheme: ResolvedTheme =
    mode === 'system' ? (systemDark ? 'dark' : 'light') : mode;

  // Controles nativos (radio, checkbox, select, scrollbar e autofill)
  // acompanham o modo resolvido via color-scheme do navegador.
  useEffect(() => {
    document.documentElement.style.colorScheme = resolvedForScheme;
  }, [resolvedForScheme]);

  const value = useMemo<ThemeModeContextValue>(() => {
    const resolved: ResolvedTheme =
      mode === 'system' ? (systemDark ? 'dark' : 'light') : mode;
    return {
      mode,
      resolved,
      setMode: (next: ThemeMode) => {
        setModeState(next);
        try {
          window.localStorage.setItem(STORAGE_KEY, next);
        } catch {
          // Sem storage disponível, a escolha vale só na sessão.
        }
      },
    };
  }, [mode, systemDark]);

  return (
    <ThemeModeContext.Provider value={value}>
      <ThemeProvider theme={value.resolved === 'dark' ? darkTheme : theme}>
        {children}
      </ThemeProvider>
    </ThemeModeContext.Provider>
  );
}
