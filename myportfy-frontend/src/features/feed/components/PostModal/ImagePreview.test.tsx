import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { CARD_CROP_DEFAULT, type CardCrop } from '../../../portfolio/card-crop';
import { renderWithProviders } from '../../../../test/render';
import { ImagePreview } from './ImagePreview';

describe('ImagePreview', () => {
  it('não renderiza nada sem prévia', () => {
    const { container } = renderWithProviders(
      <ImagePreview
        imagePreview={null}
        crop={CARD_CROP_DEFAULT}
        onCrop={vi.fn()}
        onRemove={vi.fn()}
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it('mostra a prévia preenchendo a área, sem nome do arquivo, com o botão padrão de remover', async () => {
    const onRemove = vi.fn();
    renderWithProviders(
      <ImagePreview
        imagePreview="blob:preview"
        crop={CARD_CROP_DEFAULT}
        onCrop={vi.fn()}
        onRemove={onRemove}
      />,
    );

    const frame = screen.getByRole('img', {
      name: /prévia da imagem anexada/i,
    });
    expect(frame.querySelector('img')).toHaveAttribute('src', 'blob:preview');
    expect(screen.queryByText(/\.jpg|\.png/)).not.toBeInTheDocument();

    await userEvent.click(
      screen.getByRole('button', { name: 'Remover imagem anexada' }),
    );
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it('aplica o recorte na imagem: posição do foco e zoom', () => {
    const crop: CardCrop = { focusX: 0.25, focusY: 0.75, scale: 2 };
    renderWithProviders(
      <ImagePreview
        imagePreview="blob:preview"
        crop={crop}
        onCrop={vi.fn()}
        onRemove={vi.fn()}
      />,
    );

    const frame = screen.getByRole('img', {
      name: /prévia da imagem anexada/i,
    });
    const image = frame.querySelector('img');
    expect(image?.style.objectPosition).toBe('25% 75%');
    expect(image?.style.transform).toBe('scale(2)');
  });

  it('com o ajuste padrão, nenhum estilo de recorte é aplicado', () => {
    renderWithProviders(
      <ImagePreview
        imagePreview="blob:preview"
        crop={CARD_CROP_DEFAULT}
        onCrop={vi.fn()}
        onRemove={vi.fn()}
      />,
    );

    const frame = screen.getByRole('img', {
      name: /prévia da imagem anexada/i,
    });
    const image = frame.querySelector('img');
    expect(image?.style.objectPosition).toBe('');
    expect(image?.style.transform).toBe('');
  });

  it('scroll sobre a prévia chama onCrop com zoom maior', () => {
    const onCrop = vi.fn();
    renderWithProviders(
      <ImagePreview
        imagePreview="blob:preview"
        crop={CARD_CROP_DEFAULT}
        onCrop={onCrop}
        onRemove={vi.fn()}
      />,
    );

    fireEvent.wheel(
      screen.getByRole('img', { name: /prévia da imagem anexada/i }),
      {
        deltaY: -300,
      },
    );

    expect(onCrop).toHaveBeenCalledWith({
      focusX: 0.5,
      focusY: 0.5,
      scale: expect.closeTo(Math.E, 5),
    });
  });
});
