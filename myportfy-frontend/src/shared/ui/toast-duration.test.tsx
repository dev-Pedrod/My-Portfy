import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../test/render';
import { ToastProvider, useToast } from './toast';

vi.mock('sonner', () => ({
  Toaster: () => null,
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    dismiss: vi.fn(),
  },
}));

const successMock = vi.mocked(toast.success);
const errorMock = vi.mocked(toast.error);

const Trigger = () => {
  const { showToast } = useToast();
  return (
    <>
      <button type="button" onClick={() => showToast('Aviso padrão', true)}>
        padrão
      </button>
      <button
        type="button"
        onClick={() => showToast('Aviso longo', true, 8000)}
      >
        longo
      </button>
      <button
        type="button"
        onClick={() => showToast('Erro longo', false, 8000)}
      >
        erro longo
      </button>
    </>
  );
};

describe('showToast com duração (#1054)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sem o terceiro parâmetro, não passa duração (padrão do Sonner)', async () => {
    renderWithProviders(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'padrão' }));

    expect(successMock).toHaveBeenCalledWith('Aviso padrão', undefined);
  });

  it('com duração, repassa { duration } ao Sonner no sucesso e no erro', async () => {
    renderWithProviders(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'longo' }));
    expect(successMock).toHaveBeenCalledWith('Aviso longo', {
      duration: 8000,
    });

    await userEvent.click(screen.getByRole('button', { name: 'erro longo' }));
    expect(errorMock).toHaveBeenCalledWith('Erro longo', { duration: 8000 });
  });
});
