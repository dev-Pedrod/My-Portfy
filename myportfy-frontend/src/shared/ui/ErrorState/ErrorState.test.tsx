import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import serverDownArt from '../../../assets/images/server-down.svg';
import serverDownArtDark from '../../../assets/images/server-down-dark.svg';
import { theme } from '../styles/theme';
import { ThemeModeProvider } from '../styles/theme-mode';
import { ErrorState } from '.';

const renderErrorState = (onRetry?: () => void) =>
  render(
    <ThemeModeProvider>
      <ThemeProvider theme={theme}>
        <ErrorState
          message="Não foi possível carregar o feed."
          onRetry={onRetry}
        />
      </ThemeProvider>
    </ThemeModeProvider>,
  );

describe('ErrorState (#1054)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('mostra ilustração, mensagem e botão de tentar de novo', async () => {
    const onRetry = vi.fn();
    const { container } = renderErrorState(onRetry);

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Não foi possível carregar o feed.',
    );
    const illustration = container.querySelector('img');
    expect(illustration).not.toBeNull();
    expect(illustration?.getAttribute('src')).toBe(serverDownArt);

    await userEvent.click(
      screen.getByRole('button', { name: 'Tentar novamente' }),
    );
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('no modo escuro usa a variante dark da ilustração', () => {
    window.localStorage.setItem('myportfy:theme-mode', 'dark');
    const { container } = renderErrorState(vi.fn());

    expect(container.querySelector('img')?.getAttribute('src')).toBe(
      serverDownArtDark,
    );
  });

  it('sem onRetry, não mostra o botão', () => {
    renderErrorState(undefined);

    expect(
      screen.queryByRole('button', { name: 'Tentar novamente' }),
    ).not.toBeInTheDocument();
  });
});
