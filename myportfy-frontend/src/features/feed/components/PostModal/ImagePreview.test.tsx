import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../../../test/render';
import { ImagePreview } from './ImagePreview';

describe('ImagePreview', () => {
  it('não renderiza nada sem prévia', () => {
    const { container } = renderWithProviders(
      <ImagePreview imagePreview={null} onRemove={vi.fn()} />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it('mostra a foto inteira, sem ajuste de recorte, com o botão padrão de remover (#709)', async () => {
    const onRemove = vi.fn();
    const { container } = renderWithProviders(
      <ImagePreview imagePreview="blob:preview" onRemove={onRemove} />,
    );

    const image = container.querySelector('img');
    expect(image).not.toBeNull();
    expect(image?.getAttribute('src')).toBe('blob:preview');
    // Sem recorte: nenhum transform nem object-position aplicado.
    expect(image?.style.transform).toBe('');
    expect(image?.style.objectPosition).toBe('');

    await userEvent.click(
      screen.getByRole('button', { name: 'Remover imagem anexada' }),
    );
    expect(onRemove).toHaveBeenCalledTimes(1);
  });
});
