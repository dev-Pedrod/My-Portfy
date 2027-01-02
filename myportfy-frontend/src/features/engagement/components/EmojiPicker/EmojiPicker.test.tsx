import { act, render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { afterEach, describe, expect, it } from 'vitest';

import { theme } from '../../../../shared/ui/styles/theme';
import { EmojiPicker } from '.';

class FakeViewport extends EventTarget {
  height = 500;
  width = 390;
  offsetTop = 44;
  offsetLeft = 0;
  pageTop = 0;
  pageLeft = 0;
  scale = 1;
}

const originalInnerHeight = window.innerHeight;
const originalViewport = window.visualViewport;

function setViewport(value: FakeViewport | VisualViewport | null | undefined) {
  Object.defineProperty(window, 'visualViewport', {
    value,
    configurable: true,
  });
}

function setInnerHeight(value: number) {
  Object.defineProperty(window, 'innerHeight', {
    value,
    configurable: true,
  });
}

function renderPicker() {
  render(
    <ThemeProvider theme={theme}>
      <EmojiPicker anchorRect={null} onPick={() => {}} onClose={() => {}} />
    </ThemeProvider>,
  );
  return screen.getByRole('dialog', { name: 'Escolher emoji' });
}

/**
 * Declarações da folha dentro da media de celular, lidas do CSS
 * que o styled-components gerou: o jsdom não avalia media query
 * no getComputedStyle, então a asserção é sobre a declaração que
 * o navegador aplica na tela pequena.
 */
function mobileDeclarationsOf(element: HTMLElement): string {
  const css = Array.from(document.querySelectorAll('style'))
    .map((tag) => tag.textContent ?? '')
    .join('\n');
  for (const cls of Array.from(element.classList)) {
    const marker = `@media ${theme.media.lteMedium}{.${cls}{`;
    const start = css.indexOf(marker);
    if (start === -1) continue;
    const from = start + marker.length;
    return css.slice(from, css.indexOf('}', from));
  }
  throw new Error('regra de celular da folha não encontrada no CSS gerado');
}

describe('EmojiPicker (#889)', () => {
  afterEach(() => {
    setViewport(originalViewport);
    setInnerHeight(originalInnerHeight);
  });

  it('com o teclado aberto, a folha apoia na viewport visual e encolhe com ela', () => {
    // Layout de 844px; teclado aberto: área visível de 500px a
    // partir de 44px — sobram 300px cobertos pelo teclado.
    setInnerHeight(844);
    setViewport(new FakeViewport());

    const dialog = renderPicker();
    const declarations = mobileDeclarationsOf(dialog);
    expect(declarations).toContain('bottom:300px');
    expect(declarations).toContain('max-height:min(72vh, 500px)');
  });

  it('acompanha a viewport visual quando ela muda (teclado fecha)', () => {
    setInnerHeight(844);
    const viewport = new FakeViewport();
    setViewport(viewport);

    const dialog = renderPicker();
    act(() => {
      viewport.height = 700;
      viewport.offsetTop = 0;
      viewport.dispatchEvent(new Event('resize'));
    });

    const declarations = mobileDeclarationsOf(dialog);
    expect(declarations).toContain('bottom:144px');
    expect(declarations).toContain('max-height:min(72vh, 700px)');
  });

  it('sem visualViewport, mantém o comportamento de hoje (rodapé e 72vh)', () => {
    setViewport(undefined);

    const dialog = renderPicker();
    const declarations = mobileDeclarationsOf(dialog);
    expect(declarations).toContain('bottom:0px');
    expect(declarations).toContain('max-height:72vh');
    expect(declarations).not.toContain('min(');
  });
});
