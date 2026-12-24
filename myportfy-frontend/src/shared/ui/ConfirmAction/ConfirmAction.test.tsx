import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';
import { describe, expect, it, vi } from 'vitest';

import { theme } from '../styles/theme';
import { ConfirmAction } from '.';

const renderDialog = (confirmAction: () => Promise<void>, toggle = vi.fn()) =>
  render(
    <ThemeProvider theme={theme}>
      <ConfirmAction
        isOpen
        toggle={toggle}
        confirmAction={confirmAction}
        actionTitle="Você está prestes a deletar esse item"
        errors={null}
      />
    </ThemeProvider>,
  );

describe('ConfirmAction', () => {
  it('durante a ação, mostra o envio, bloqueia o cancelar e não repete a confirmação', async () => {
    const user = userEvent.setup();
    let resolveAction: () => void = () => {};
    const confirmAction = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveAction = resolve;
        }),
    );
    const toggle = vi.fn();
    renderDialog(confirmAction, toggle);

    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(confirmAction).toHaveBeenCalledTimes(1);

    // Envio visível e cancelar desabilitado enquanto a ação não termina.
    expect(screen.getByRole('status', { name: 'Aguarde' })).toBeVisible();
    const cancel = screen.getByRole('button', { name: 'Cancelar' });
    expect(cancel).toHaveAttribute('aria-disabled', 'true');
    await user.click(cancel);
    expect(toggle).not.toHaveBeenCalled();

    resolveAction();
    await waitFor(() =>
      expect(
        screen.queryByRole('status', { name: 'Aguarde' }),
      ).not.toBeInTheDocument(),
    );
    expect(confirmAction).toHaveBeenCalledTimes(1);
  });

  it('confirmar uma vez chama a ação uma vez', async () => {
    const user = userEvent.setup();
    const confirmAction = vi.fn(async () => undefined);
    renderDialog(confirmAction);

    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    await waitFor(() => expect(confirmAction).toHaveBeenCalledTimes(1));
  });
});
