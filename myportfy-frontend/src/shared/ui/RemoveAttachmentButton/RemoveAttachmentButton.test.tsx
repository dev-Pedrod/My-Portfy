import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../../test/render';
import { RemoveAttachmentButton } from '.';

describe('RemoveAttachmentButton', () => {
  it('renderiza o botão com o nome acessível padrão dos composers', () => {
    renderWithProviders(<RemoveAttachmentButton onClick={vi.fn()} />);

    expect(
      screen.getByRole('button', { name: 'Remover imagem anexada' }),
    ).toBeInTheDocument();
  });

  it('chama onClick ao clicar', async () => {
    const onClick = vi.fn();
    renderWithProviders(<RemoveAttachmentButton onClick={onClick} />);

    await userEvent.click(
      screen.getByRole('button', { name: 'Remover imagem anexada' }),
    );

    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
