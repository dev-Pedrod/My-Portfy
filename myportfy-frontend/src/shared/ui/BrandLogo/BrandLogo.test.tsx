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

describe('BrandLogoMark com tom forçado (#916)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  const expectMarkTone = (container: HTMLElement, dark: boolean) => {
    const src = container.querySelector('img')?.getAttribute('src') ?? '';
    // Mesmo padrão do describe acima: data URI confere pelas cores
    // gravadas no SVG; caminho de arquivo, pelo nome da variante.
    if (src.startsWith('data:image/svg+xml')) {
      const decoded = decodeURIComponent(src);
      if (dark) {
        expect(decoded).toContain('#05070D');
        expect(decoded).not.toContain('#222222');
      } else {
        expect(decoded).toContain('#222222');
        expect(decoded).not.toContain('#05070D');
      }
    } else if (dark) {
      expect(src).toContain('logo-m-dark.svg');
    } else {
      expect(src).toContain('logo-m.svg');
      expect(src).not.toContain('logo-m-dark.svg');
    }
  };

  it('tone="dark" usa a variante escura mesmo com o app no claro', () => {
    const { container } = render(
      <ThemeModeProvider>
        <BrandLogoMark tone="dark" />
      </ThemeModeProvider>,
    );
    expectMarkTone(container, true);
  });

  it('tone="light" usa a variante clara mesmo com o app no escuro', () => {
    window.localStorage.setItem('myportfy:theme-mode', 'dark');
    const { container } = render(
      <ThemeModeProvider>
        <BrandLogoMark tone="light" />
      </ThemeModeProvider>,
    );
    expectMarkTone(container, false);
  });
});
