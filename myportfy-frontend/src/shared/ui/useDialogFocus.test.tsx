import { useState } from 'react';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '../../test/render';
import { useDialogFocus } from './useDialogFocus';

const Harness = () => {
  const [open, setOpen] = useState(false);
  const ref = useDialogFocus<HTMLDivElement>(() => setOpen(false), open);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Abrir
      </button>
      {open && (
        <div ref={ref} role="dialog" aria-modal="true" aria-label="Teste">
          <button type="button">Primeiro</button>
          <button type="button">Último</button>
        </div>
      )}
    </>
  );
};

describe('useDialogFocus', () => {
  // Regressão da #322 — coberto por este teste (auditoria #734).
  it('foca ao abrir, prende Tab, Esc fecha e devolve o foco', async () => {
    renderWithProviders(<Harness />);
    const opener = screen.getByRole('button', { name: 'Abrir' });
    await userEvent.click(opener);

    expect(screen.getByRole('button', { name: 'Primeiro' })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Último' })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Primeiro' })).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(screen.getByRole('button', { name: 'Último' })).toHaveFocus();

    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(opener).toHaveFocus();
  });
});
