import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { theme } from '../../../../shared/ui/styles/theme';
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
  afterEach(() => {
    vi.useRealTimers();
  });

  it('clique direto aplica curtir (coração) como padrão, sem setinha', async () => {
    const onToggle = renderButton();
    expect(
      screen.queryByLabelText('Escolher tipo de reação'),
    ).not.toBeInTheDocument();
    await userEvent.click(screen.getByLabelText(/Reagir à publicação/));
    expect(onToggle).toHaveBeenCalledWith('LIKE');
  });

  it('hover abre a bandeja e escolher outra reação troca o tipo', async () => {
    const onToggle = renderButton();
    const main = screen.getByLabelText(/Reagir à publicação/);
    await userEvent.hover(main);
    const boost = await screen.findByRole('menuitem', {
      name: 'Impulsionar',
    });
    await userEvent.click(boost);
    expect(onToggle).toHaveBeenCalledWith('LIGHTNING');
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
  });

  it('clicar de novo com reação ativa remove (mesmo tipo)', async () => {
    const onToggle = renderButton({ myReaction: 'LIGHTNING' });
    await userEvent.click(screen.getByLabelText(/Remover reação/));
    expect(onToggle).toHaveBeenCalledWith('LIGHTNING');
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
