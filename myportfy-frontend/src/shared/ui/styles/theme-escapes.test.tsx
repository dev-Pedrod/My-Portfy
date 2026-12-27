import { render } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { describe, expect, it } from 'vitest';

import { Confetti } from '../../../features/auth/components/SignupComponent/Confetti';
import { PulseWrap } from '../../../features/auth/components/SignupComponent/wizard-styles';
import { DropOverlay } from '../FileDrop';
import { darkTheme, theme, type AppTheme } from './theme';

/**
 * Superfícies que escaparam do tema escuro (#909): véu do
 * FileDrop, confete do cadastro e anel do assistente liam o tema
 * claro mesmo no escuro. A prova é o CSS que o styled-components
 * gera sob cada tema (o jsdom não resolve o tema sozinho): no
 * claro os valores são os de sempre; no escuro, os tokens
 * escuros dos mesmos papéis. A borda do UpdatePassword é
 * coberta em `theme.test.ts` (o componente inteiro exige
 * roteador e mutações; o papel do tema lá é o mesmo `useTheme`).
 */

const generatedCss = () =>
  Array.from(document.querySelectorAll('style'))
    .map((tag) => tag.textContent ?? '')
    .join('\n');

function declarationsOf(element: HTMLElement): string {
  const css = generatedCss();
  for (const cls of Array.from(element.classList)) {
    const marker = `.${cls}{`;
    const start = css.indexOf(marker);
    if (start === -1) continue;
    const from = start + marker.length;
    return css.slice(from, css.indexOf('}', from));
  }
  throw new Error('regra do elemento não encontrada no CSS gerado');
}

function pulseKeyframesOf(wrap: HTMLElement): string {
  const css = generatedCss();
  for (const cls of Array.from(wrap.classList)) {
    const start = css.indexOf(`.${cls} button`);
    if (start === -1) continue;
    const declarations = css.slice(start, css.indexOf('}', start));
    const name = /animation:([\w-]+)/.exec(declarations)?.[1];
    if (!name) continue;
    const marker = `@keyframes ${name}{`;
    const keyframesStart = css.indexOf(marker);
    if (keyframesStart === -1) continue;
    const from = keyframesStart + marker.length;
    return css.slice(from, css.indexOf('}}', from));
  }
  throw new Error('keyframes do anel não encontrados no CSS gerado');
}

const renderIn = (appTheme: AppTheme, ui: React.ReactNode) =>
  render(<ThemeProvider theme={appTheme}>{ui}</ThemeProvider>);

describe('dark theme escapes, generated CSS (#909)', () => {
  it('drop overlay veil is mintSoft of the active theme', () => {
    const light = renderIn(theme, <DropOverlay />);
    expect(
      declarationsOf(light.container.firstElementChild as HTMLElement),
    ).toContain(`background:${theme.colors.mintSoft}E6`);
    light.unmount();

    const dark = renderIn(darkTheme, <DropOverlay />);
    const declarations = declarationsOf(
      dark.container.firstElementChild as HTMLElement,
    );
    expect(declarations).toContain(`background:${darkTheme.colors.mintSoft}E6`);
    expect(declarations).toContain(`color:${darkTheme.colors.navy}`);
    expect(declarations).not.toContain(theme.colors.mintSoft);
  });

  it('confetti pieces carry the active theme colors', () => {
    const light = renderIn(theme, <Confetti />);
    const lightCss = Array.from(light.container.querySelectorAll('span'))
      .map((piece) => declarationsOf(piece))
      .join('\n');
    expect(lightCss).toContain(`background:${theme.colors.navy}`);
    expect(lightCss).toContain(`background:${theme.colors.mintDark}`);
    light.unmount();

    const dark = renderIn(darkTheme, <Confetti />);
    const darkCss = Array.from(dark.container.querySelectorAll('span'))
      .map((piece) => declarationsOf(piece))
      .join('\n');
    expect(darkCss).toContain(`background:${darkTheme.colors.navy}`);
    expect(darkCss).toContain(`background:${darkTheme.colors.mint}`);
    expect(darkCss).not.toContain(theme.colors.navy);
  });

  it('signup ring pulses with the active theme colors', () => {
    const light = renderIn(
      theme,
      <PulseWrap $pulse>
        <button type="submit">Enviar</button>
      </PulseWrap>,
    );
    expect(
      pulseKeyframesOf(light.container.firstElementChild as HTMLElement),
    ).toContain(theme.colors.pulseMint);
    light.unmount();

    const dark = renderIn(
      darkTheme,
      <PulseWrap $pulse>
        <button type="submit">Enviar</button>
      </PulseWrap>,
    );
    const keyframes = pulseKeyframesOf(
      dark.container.firstElementChild as HTMLElement,
    );
    expect(keyframes).toContain(darkTheme.colors.pulseMint);
    expect(keyframes).not.toContain(theme.colors.pulseMint);
  });
});
