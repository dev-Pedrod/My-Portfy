import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { theme } from '../../../../shared/ui/styles/theme';
import {
  readRecentEmojis,
  rememberRecentEmoji,
  resetRecentEmojis,
} from '../../reactions/recents';
import { ReactionButton } from '.';

function renderButton(
  overrides: Partial<Parameters<typeof ReactionButton>[0]> = {},
) {
  const onToggle = vi.fn();
  render(
    <ThemeProvider theme={theme}>
      <ReactionButton
        myReaction={null}
        reactionCount={3}
        ariaLabel="Reagir à publicação"
        onToggle={onToggle}
        {...overrides}
      />
    </ThemeProvider>,
  );
  return onToggle;
}

describe('ReactionButton (#123)', () => {
  beforeEach(() => {
    localStorage.clear();
    resetRecentEmojis();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('clique direto aplica curtir (coração) como padrão, sem setinha', async () => {
    const onToggle = renderButton();
    expect(
      screen.queryByLabelText('Escolher tipo de reação'),
    ).not.toBeInTheDocument();
    await userEvent.click(screen.getByLabelText(/Reagir à publicação/));
    expect(onToggle).toHaveBeenCalledWith('❤️');
  });

  it('hover abre a bandeja e escolher outra reação troca o tipo', async () => {
    const onToggle = renderButton();
    const main = screen.getByLabelText(/Reagir à publicação/);
    await userEvent.hover(main);
    const boost = await screen.findByRole('menuitem', {
      name: 'Impulsionar',
    });
    await userEvent.click(boost);
    expect(onToggle).toHaveBeenCalledWith('⚡');
  });

  it('foco pelo teclado abre as opções', async () => {
    renderButton();
    await userEvent.tab();
    expect(
      await screen.findByRole('menuitem', { name: 'Curtir' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('menuitem', { name: 'Aplaudir' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Ideia' })).toBeInTheDocument();
    expect(
      screen.getByRole('menuitem', { name: 'Mais emojis' }),
    ).toBeInTheDocument();
  });

  it('clicar de novo com reação ativa remove (mesmo tipo)', async () => {
    const onToggle = renderButton({ myReaction: '⚡' });
    await userEvent.click(screen.getByLabelText(/Remover reação/));
    expect(onToggle).toHaveBeenCalledWith('⚡');
  });

  it('botão mostra o meu emoji quando reagi fora dos clássicos (#854)', () => {
    renderButton({ myReaction: '🔥' });
    const main = screen.getByLabelText(/Remover reação/);
    expect(main.textContent).toContain('🔥');
    expect(main).toHaveAttribute('aria-pressed', 'true');
  });

  it('bandeja mostra os recentes primeiro e os clássicos preenchem (#854)', async () => {
    rememberRecentEmoji('🙏');
    rememberRecentEmoji('🔥');
    renderButton();
    await userEvent.hover(screen.getByLabelText(/Reagir à publicação/));
    const items = await screen.findAllByRole('menuitem');
    expect(items.map((item) => item.getAttribute('aria-label'))).toEqual([
      'Reagir com 🔥',
      'Reagir com 🙏',
      'Curtir',
      'Impulsionar',
      'Aplaudir',
      'Mais emojis',
    ]);
  });

  it('escolher da bandeja registra o emoji nos recentes (#854)', async () => {
    const onToggle = renderButton();
    await userEvent.hover(screen.getByLabelText(/Reagir à publicação/));
    await userEvent.click(
      await screen.findByRole('menuitem', { name: 'Aplaudir' }),
    );
    expect(onToggle).toHaveBeenCalledWith('👏');
    expect(readRecentEmojis()[0]).toBe('👏');
  });

  it('"+" abre o picker e escolher um emoji aplica e fecha (#854)', async () => {
    const onToggle = renderButton();
    await userEvent.hover(screen.getByLabelText(/Reagir à publicação/));
    await userEvent.click(
      await screen.findByRole('menuitem', { name: 'Mais emojis' }),
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'Escolher emoji',
    });
    await userEvent.type(screen.getByLabelText('Buscar emoji'), 'foguete');
    await userEvent.click(
      await screen.findByRole('button', { name: /reagir com foguete/i }),
    );
    expect(onToggle).toHaveBeenCalledWith('🚀');
    expect(dialog).not.toBeInTheDocument();
    expect(readRecentEmojis()[0]).toBe('🚀');
  });

  it('toque curto (iOS): a sequência do toque não abre a bandeja e o 1º toque já reage (#830)', () => {
    const onToggle = renderButton();
    const main = screen.getByLabelText(/Reagir à publicação/);
    // Sequência real do Safari iOS num toque curto: pointerdown/up
    // de toque e, antes do click, o mouseover SINTÉTICO do qual o
    // React deriva o mouseenter. Era esse mouseenter que abria a
    // bandeja no meio do toque — e o Safari, vendo conteúdo novo
    // surgir sob o dedo, engole o click: o 1º toque só "passava o
    // mouse" e o 2º é que reagia (#830). Toque não pode abrir a
    // bandeja por hover/foco; no toque, bandeja é só no toque longo.
    fireEvent.pointerDown(main, { pointerType: 'touch' });
    fireEvent.pointerUp(main, { pointerType: 'touch' });
    fireEvent.mouseOver(main);
    fireEvent.focusIn(main);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    fireEvent.click(main);
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(onToggle).toHaveBeenCalledWith('❤️');
  });

  it('toque longo abre a bandeja sem curtir ao soltar', () => {
    vi.useFakeTimers();
    const onToggle = renderButton();
    const main = screen.getByLabelText(/Reagir à publicação/);
    fireEvent.pointerDown(main, { pointerType: 'touch' });
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(
      screen.getByRole('menuitem', { name: 'Curtir' }),
    ).toBeInTheDocument();
    fireEvent.pointerUp(main, { pointerType: 'touch' });
    fireEvent.click(main);
    expect(onToggle).not.toHaveBeenCalled();
  });
});
