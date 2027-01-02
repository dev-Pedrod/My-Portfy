import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { useCloseOnOutside } from './useCloseOnOutside';

function Popup() {
  const [open, setOpen] = useState(false);
  const ref = useCloseOnOutside<HTMLDivElement>(open, () => setOpen(false));
  return (
    <div>
      <div ref={ref}>
        <button type="button" onClick={() => setOpen((v) => !v)}>
          Abrir
        </button>
        {open && <div role="menu">Opções</div>}
      </div>
      <button type="button">Fora</button>
    </div>
  );
}

describe('useCloseOnOutside', () => {
  it('clicar fora fecha e Esc fecha', async () => {
    render(<Popup />);
    await userEvent.click(screen.getByRole('button', { name: 'Abrir' }));
    expect(screen.getByRole('menu')).toBeInTheDocument();
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Fora' }));
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Abrir' }));
    expect(screen.getByRole('menu')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });
});
