import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { ThemeModeProvider } from '../styles/theme-mode';
import { useThemedArt } from '.';

const Probe = () => {
  const src = useThemedArt('/artes/cena.svg', '/artes/cena-dark.svg');
  return <img src={src} alt="arte" />;
};

describe('useThemedArt', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('usa o arquivo original no modo claro', () => {
    render(
      <ThemeModeProvider>
        <Probe />
      </ThemeModeProvider>,
    );

    expect(screen.getByAltText('arte').getAttribute('src')).toBe(
      '/artes/cena.svg',
    );
  });

  it('troca para a variante escura quando o modo resolvido é escuro', () => {
    window.localStorage.setItem('myportfy:theme-mode', 'dark');
    render(
      <ThemeModeProvider>
        <Probe />
      </ThemeModeProvider>,
    );

    expect(screen.getByAltText('arte').getAttribute('src')).toBe(
      '/artes/cena-dark.svg',
    );
  });
});
