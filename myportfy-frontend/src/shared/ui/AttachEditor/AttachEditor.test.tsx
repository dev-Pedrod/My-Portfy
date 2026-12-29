import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../../test/render';
import { AttachEditor, type AttachPhoto } from '.';

// A queima em canvas não roda no jsdom: o módulo é substituído
// por um resultado pronto, e os testes conferem o contrato do
// editor (quem foi editado entra no mapa do onDone).
vi.mock('./burn', () => ({
  burnAttachEdit: vi.fn(async (url: string) => ({
    file: new File(['editada'], 'editada.jpg', { type: 'image/jpeg' }),
    dataUrl: `data:image/jpeg;base64,${url}`,
  })),
}));

const photo = (partial: Partial<AttachPhoto>): AttachPhoto => ({
  key: 'k1',
  url: 'blob:foto-1',
  isGif: false,
  isPng: false,
  ...partial,
});

function renderEditor(
  photos: AttachPhoto[],
  onDone = vi.fn(),
  onClose = vi.fn(),
) {
  renderWithProviders(
    <AttachEditor
      photos={photos}
      initialIndex={0}
      onDone={onDone}
      onClose={onClose}
    />,
  );
  return { onDone, onClose };
}

describe('AttachEditor (#1041)', () => {
  it('mostra a foto, o contador e a faixa de miniaturas com várias fotos', () => {
    renderEditor([
      photo({ key: 'a', url: 'blob:a' }),
      photo({ key: 'b', url: 'blob:b' }),
    ]);
    expect(
      screen.getByRole('dialog', { name: 'Editar fotos' }),
    ).toBeInTheDocument();
    expect(screen.getByText('1 de 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Foto 1' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Foto 2' })).toBeInTheDocument();
  });

  it('Avançar sem edição anexa o original: o mapa de queimadas vem vazio', async () => {
    const { onDone } = renderEditor([photo({})]);
    await userEvent.click(screen.getByRole('button', { name: 'Avançar' }));
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    const burned = onDone.mock.calls[0][0] as Map<string, unknown>;
    expect(burned.size).toBe(0);
  });

  it('Cancelar fecha sem anexar', async () => {
    const { onDone, onClose } = renderEditor([photo({})]);
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onDone).not.toHaveBeenCalled();
  });

  it('GIF não edita: mostra o aviso e o botão Editar fica desabilitado', () => {
    renderEditor([photo({ isGif: true, url: 'blob:gif' })]);
    expect(
      screen.getByText(/GIF publica animado, como está/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Editar' })).toBeDisabled();
  });

  it('Editar abre as ferramentas; ajustar o brilho e concluir marca a foto como editada', async () => {
    const { onDone } = renderEditor([photo({})]);
    await userEvent.click(screen.getByRole('button', { name: 'Editar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Ajustes' }));
    fireEvent.change(screen.getByLabelText('Brilho'), {
      target: { value: '30' },
    });
    await userEvent.click(screen.getByRole('button', { name: 'Concluído' }));
    await userEvent.click(screen.getByRole('button', { name: 'Avançar' }));
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    const burned = onDone.mock.calls[0][0] as Map<
      string,
      { file: File; dataUrl: string }
    >;
    expect(burned.size).toBe(1);
    expect(burned.get('k1')?.file.name).toBe('editada.jpg');
  });

  it('Recortar: a aba Proporção oferece Original e 1:1', async () => {
    renderEditor([photo({})]);
    await userEvent.click(screen.getByRole('button', { name: 'Editar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Proporção' }));
    expect(
      screen.getByRole('button', { name: 'Original' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '1:1' })).toBeInTheDocument();
  });

  it('Restaurar zera a edição da foto', async () => {
    const { onDone } = renderEditor([photo({})]);
    await userEvent.click(screen.getByRole('button', { name: 'Editar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Ajustes' }));
    fireEvent.change(screen.getByLabelText('Contraste'), {
      target: { value: '40' },
    });
    await userEvent.click(
      screen.getByRole('button', { name: 'Restaurar edição' }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Concluído' }));
    await userEvent.click(screen.getByRole('button', { name: 'Avançar' }));
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    const burned = onDone.mock.calls[0][0] as Map<string, unknown>;
    expect(burned.size).toBe(0);
  });
});
