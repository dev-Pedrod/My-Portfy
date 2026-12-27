import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { ThemeModeProvider } from '../styles/theme-mode';
import { BrandLogo, BrandLogoMark } from '.';

function renderBrandLogos() {
  return render(
    <ThemeModeProvider>
      <BrandLogo />
      <BrandLogoMark />
    </ThemeModeProvider>,
  );
}

describe('BrandLogo', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('usa os arquivos originais no modo claro', () => {
    const { container } = renderBrandLogos();
    const sources = Array.from(container.querySelectorAll('img')).map((img) =>
      img.getAttribute('src'),
    );

    expect(sources[0]).toContain('logo.svg');
    expect(sources[0]).not.toContain('logo-dark.svg');
    // A marca pequena pode ser embutida pelo Vite como data URI; nesse
    // caso a troca é conferida pelas cores gravadas no SVG.
    if (sources[1]?.startsWith('data:image/svg+xml')) {
      const decoded = decodeURIComponent(sources[1]);
      expect(decoded).toContain('#222222');
      expect(decoded).not.toContain('#05070D');
    } else {
      expect(sources[1]).toContain('logo-m.svg');
      expect(sources[1]).not.toContain('logo-m-dark.svg');
    }
  });

  it('troca para as variantes escuras quando o modo resolvido é escuro', () => {
    window.localStorage.setItem('myportfy:theme-mode', 'dark');
    const { container } = renderBrandLogos();
    const sources = Array.from(container.querySelectorAll('img')).map((img) =>
      img.getAttribute('src'),
    );

    expect(sources[0]).toContain('logo-dark.svg');
    if (sources[1]?.startsWith('data:image/svg+xml')) {
      const decoded = decodeURIComponent(sources[1]);
      expect(decoded).toContain('#05070D');
      expect(decoded).not.toContain('#222222');
    } else {
      expect(sources[1]).toContain('logo-m-dark.svg');
    }
  });
});
