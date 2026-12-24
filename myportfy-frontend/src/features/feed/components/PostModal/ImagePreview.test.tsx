import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../../../test/render';
import { ImagePreview } from './ImagePreview';

describe('ImagePreview', () => {
  it('não renderiza nada sem prévia', () => {
    const { container } = renderWithProviders(
      <ImagePreview imagePreview={null} fileName={null} onRemove={vi.fn()} />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it('mostra a prévia com o botão padrão de remover e chama onRemove', async () => {
    const onRemove = vi.fn();
    renderWithProviders(
      <ImagePreview
        imagePreview="blob:preview"
        fileName="foto.jpg"
        onRemove={onRemove}
      />,
    );

    expect(screen.getByText(/foto\.jpg/)).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole('button', { name: 'Remover imagem anexada' }),
    );

    expect(onRemove).toHaveBeenCalledTimes(1);
  });
});
