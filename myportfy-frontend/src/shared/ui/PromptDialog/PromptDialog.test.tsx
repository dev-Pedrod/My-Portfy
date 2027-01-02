import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../../test/render';
import { PromptDialog } from './index';

const renderDialog = (
  overrides: Partial<Parameters<typeof PromptDialog>[0]> = {},
) => {
  const props = {
    isOpen: true,
    title: 'Salvar como preset',
    label: 'Nome do preset',
    initialValue: 'Meu preset',
    confirmLabel: 'Salvar',
    onConfirm: vi.fn(),
    onCancel: vi.fn(),
    ...overrides,
  };
  renderWithProviders(<PromptDialog {...props} />);
  return props;
};

describe('PromptDialog (#653)', () => {
  it('abrir mostra o valor inicial e não confirma nada', () => {
    const props = renderDialog();
    expect(screen.getByLabelText('Nome do preset')).toHaveValue('Meu preset');
    expect(props.onConfirm).not.toHaveBeenCalled();
  });

  it('cancelar não confirma e chama onCancel', async () => {
    const user = userEvent.setup();
    const props = renderDialog();
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(props.onCancel).toHaveBeenCalledTimes(1);
    expect(props.onConfirm).not.toHaveBeenCalled();
  });

  it('confirmar salva exatamente 1 vez com o nome digitado (trim)', async () => {
    const user = userEvent.setup();
    const props = renderDialog();
    const input = screen.getByLabelText('Nome do preset');
    await user.clear(input);
    await user.type(input, '  Seção de preços  ');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(props.onConfirm).toHaveBeenCalledTimes(1);
    expect(props.onConfirm).toHaveBeenCalledWith('Seção de preços');
  });

  it('nome vazio não confirma: botão desabilitado e Enter não salva', async () => {
    const user = userEvent.setup();
    const props = renderDialog();
    const input = screen.getByLabelText('Nome do preset');
    await user.clear(input);
    await user.type(input, '   ');
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();
    await user.type(input, '{enter}');
    expect(props.onConfirm).not.toHaveBeenCalled();
  });

  it('fechado não renderiza nada', () => {
    renderDialog({ isOpen: false });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
