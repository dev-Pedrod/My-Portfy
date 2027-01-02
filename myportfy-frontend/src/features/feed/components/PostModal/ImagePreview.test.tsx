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

  it('com ajuste de feed, a prévia carrega o enquadramento da exibição (#1020)', () => {
    // Voltar do editor sem ver o ajuste aplicado na prévia era
    // metade do relato: o autor não tinha confirmação nenhuma de
    // que o arrasto tinha pego. A prévia é a foto do feed no
    // composer: com ajuste, ela aplica o MESMO estilo da exibição
    // (feedFrameStyle: foco como object-position/origem e zoom
    // como escala, em cover).
    const { container } = renderWithProviders(
      <ImagePreview
        imagePreview="blob:preview"
        onRemove={vi.fn()}
        frame={{ focusX: 0.25, focusY: 0.75, scale: 2, detailCrop: null }}
      />,
    );

    const image = container.querySelector('img');
    expect(image?.style.objectFit).toBe('cover');
    expect(image?.style.objectPosition).toBe('25% 75%');
    expect(image?.style.transformOrigin).toBe('25% 75%');
    expect(image?.style.transform).toBe('scale(2)');
  });

  it('sem ajuste de feed, a prévia segue a foto inteira, mesmo com corte do detalhe (#1020)', () => {
    const { container } = renderWithProviders(
      <ImagePreview
        imagePreview="blob:preview"
        onRemove={vi.fn()}
        frame={{
          focusX: 0.5,
          focusY: 0.5,
          scale: 1,
          detailCrop: { x: 0.1, y: 0.1, width: 0.8, height: 0.8 },
        }}
      />,
    );

    const image = container.querySelector('img');
    expect(image?.style.transform).toBe('');
    expect(image?.style.objectPosition).toBe('');
    expect(image?.style.objectFit).toBe('');
  });
});
