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
  // Regressão da #698 — coberto por este teste (auditoria #734).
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

  it('tom destrutivo mostra o aviso de irreversível e não há botão X (#701)', () => {
    render(
      <ThemeProvider theme={theme}>
        <ConfirmAction
          isOpen
          toggle={vi.fn()}
          confirmAction={vi.fn()}
          actionTitle="Você está prestes a deletar esse item"
          errors={null}
          tone="danger"
        />
      </ThemeProvider>,
    );
    expect(screen.getByText('Essa ação não pode ser desfeita.')).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Fechar' }),
    ).not.toBeInTheDocument();
    // O foco inicial cai no Cancelar (padrão seguro p/ destrutivo).
    expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveFocus();
  });

  it('tom neutro usa a descrição de quem chama', () => {
    render(
      <ThemeProvider theme={theme}>
        <ConfirmAction
          isOpen
          toggle={vi.fn()}
          confirmAction={vi.fn()}
          actionTitle="Descartar alterações?"
          errors={null}
          tone="neutral"
          description="O rascunho volta ao estado salvo."
        />
      </ThemeProvider>,
    );
    expect(screen.getByText('O rascunho volta ao estado salvo.')).toBeVisible();
  });
});
