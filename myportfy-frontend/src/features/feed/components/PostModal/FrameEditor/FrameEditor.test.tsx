import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../../../../test/render';
import {
  IMAGE_FRAME_DEFAULT,
  type ImageFrame,
} from '../../PostComponent/feed-image-frame';
import { FrameEditor } from './index';

const IMAGE_URL = 'https://exemplo.com/foto.png';

function renderEditor(
  initialFrame: ImageFrame = IMAGE_FRAME_DEFAULT,
  onDone = vi.fn(),
  onClose = vi.fn(),
) {
  renderWithProviders(
    <FrameEditor
      imageUrl={IMAGE_URL}
      initialFrame={initialFrame}
      onDone={onDone}
      onClose={onClose}
    />,
  );
  return { onDone, onClose };
}

/** Simula o carregamento da imagem com as dimensões dadas. */
function loadWithSize(img: HTMLImageElement, width: number, height: number) {
  Object.defineProperty(img, 'naturalWidth', {
    value: width,
    configurable: true,
  });
  Object.defineProperty(img, 'naturalHeight', {
    value: height,
    configurable: true,
  });
  fireEvent.load(img);
}

/** Toque sintético no formato que os listeners nativos de toque leem. */
function touchPoint(
  identifier: number,
  clientX: number,
  clientY: number,
  target: HTMLElement,
) {
  return { identifier, clientX, clientY, target };
}

/** Finge a caixa do palco para os gestos terem geometria no jsdom. */
function stubRect(element: HTMLElement, width: number, height: number) {
  vi.spyOn(element, 'getBoundingClientRect').mockReturnValue({
    x: 0,
    y: 0,
    left: 0,
    top: 0,
    right: width,
    bottom: height,
    width,
    height,
    toJSON: () => ({}),
  } as DOMRect);
}

describe('FrameEditor (#1014)', () => {
  it('abre na aba do feed, sem ajuste: nenhuma aba tem pontinho', () => {
    renderEditor();
    expect(screen.getByRole('tab', { name: 'No feed' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('tab', { name: 'Post aberto' })).toBeVisible();
    expect(screen.getByLabelText('Zoom')).toHaveValue('1');
  });

  it('ajustar o zoom marca a aba do feed com o pontinho; Restaurar desmarca', async () => {
    renderEditor();
    fireEvent.change(screen.getByLabelText('Zoom'), {
      target: { value: '2' },
    });

    await userEvent.click(screen.getByRole('tab', { name: /post aberto/i }));
    expect(
      screen.getByRole('tab', { name: 'No feed (com ajuste)' }),
    ).toBeVisible();

    await userEvent.click(
      screen.getByRole('tab', { name: 'No feed (com ajuste)' }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Restaurar' }));
    expect(screen.getByLabelText('Zoom')).toHaveValue('1');
    expect(screen.getByRole('tab', { name: 'No feed' })).toBeVisible();
  });

  it('arrastar na prévia do feed move o foco (gesto sobre a matemática compartilhada)', async () => {
    const { onDone } = renderEditor();
    const stage = document.querySelector('img')!.parentElement!;
    stubRect(stage, 200, 200);
    fireEvent.pointerDown(stage, { pointerId: 1, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(stage, { pointerId: 1, clientX: 150, clientY: 100 });
    fireEvent.pointerUp(stage, { pointerId: 1, clientX: 150, clientY: 100 });

    await userEvent.click(screen.getByRole('button', { name: 'Pronto' }));
    expect(onDone).toHaveBeenCalledWith(
      expect.objectContaining({ focusX: 0.25, focusY: 0.5, scale: 1 }),
    );
  });

  it('"Pronto" devolve o ajuste; fechar descarta sem devolver', async () => {
    const { onDone, onClose } = renderEditor();
    fireEvent.change(screen.getByLabelText('Zoom'), {
      target: { value: '2.5' },
    });
    await userEvent.click(screen.getByRole('button', { name: 'Pronto' }));
    expect(onDone).toHaveBeenCalledWith({
      focusX: 0.5,
      focusY: 0.5,
      scale: 2.5,
      detailCrop: null,
    });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('fechar pelo X chama onClose e nunca onDone', async () => {
    const { onDone, onClose } = renderEditor();
    await userEvent.click(
      screen.getByRole('button', { name: 'Fechar ajuste' }),
    );
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onDone).not.toHaveBeenCalled();
  });

  it('aba do post aberto: "Livre" cria o corte e o pontinho; "Original" limpa', async () => {
    const { onDone } = renderEditor();
    await userEvent.click(screen.getByRole('tab', { name: /post aberto/i }));
    await userEvent.click(screen.getByRole('button', { name: 'Livre' }));
    expect(
      screen.getByRole('tab', { name: 'Post aberto (com ajuste)' }),
    ).toBeVisible();

    await userEvent.click(screen.getByRole('button', { name: 'Pronto' }));
    expect(onDone).toHaveBeenCalledWith(
      expect.objectContaining({
        detailCrop: { x: 0.1, y: 0.1, width: 0.8, height: 0.8 },
      }),
    );
  });

  it('chip de formato aplica o maior retângulo daquele formato, centrado', async () => {
    const { onDone } = renderEditor();
    await userEvent.click(screen.getByRole('tab', { name: /post aberto/i }));
    const img = document.querySelector('img')!;
    loadWithSize(img, 1600, 900);
    await userEvent.click(screen.getByRole('button', { name: '1:1' }));

    await userEvent.click(screen.getByRole('button', { name: 'Pronto' }));
    const frame = onDone.mock.calls[0][0] as ImageFrame;
    // Foto 16:9: o maior quadrado usa a altura toda (1) e
    // 9/16 da largura, centrado.
    expect(frame.detailCrop?.height).toBeCloseTo(1);
    expect(frame.detailCrop?.width).toBeCloseTo(9 / 16);
    expect(frame.detailCrop?.x).toBeCloseTo((1 - 9 / 16) / 2);
    expect(frame.detailCrop?.y).toBeCloseTo(0);
  });

  it('arrastar por dentro do retângulo move o corte', async () => {
    const initial: ImageFrame = {
      ...IMAGE_FRAME_DEFAULT,
      detailCrop: { x: 0.2, y: 0.2, width: 0.5, height: 0.5 },
    };
    const { onDone } = renderEditor(initial);
    await userEvent.click(screen.getByRole('tab', { name: /post aberto/i }));
    const stage = document.querySelector('img')!.parentElement!;
    stubRect(stage, 400, 400);
    // Ponto dentro do corte: fração (0.4, 0.4) = (160, 160)px.
    fireEvent.pointerDown(stage, { pointerId: 1, clientX: 160, clientY: 160 });
    fireEvent.pointerMove(stage, { pointerId: 1, clientX: 200, clientY: 200 });
    fireEvent.pointerUp(stage, { pointerId: 1, clientX: 200, clientY: 200 });

    await userEvent.click(screen.getByRole('button', { name: 'Pronto' }));
    const frame = onDone.mock.calls[0][0] as ImageFrame;
    expect(frame.detailCrop?.x).toBeCloseTo(0.3);
    expect(frame.detailCrop?.y).toBeCloseTo(0.3);
    expect(frame.detailCrop?.width).toBeCloseTo(0.5);
  });

  it('prévia do feed: foto larga sem ajuste sai INTEIRA (contain), como a exibição (#1019)', () => {
    renderEditor();
    const img = document.querySelector('img')! as HTMLImageElement;
    loadWithSize(img, 1600, 900);
    // A exibição (#857) mostra a foto inteira de 4:5 para cima; a
    // prévia em cover fixo prometia um recorte que o feed não faz.
    expect(img.style.objectFit).toBe('contain');
  });

  it('prévia do feed: foto alta sem ajuste segue em cover, como a exibição (#1019)', () => {
    renderEditor();
    const img = document.querySelector('img')! as HTMLImageElement;
    loadWithSize(img, 900, 1600);
    expect(img.style.objectFit).toBe('cover');
  });

  it('prévia do feed: com ajuste (zoom), o encaixe volta ao cover do frame (#1019)', () => {
    renderEditor();
    const img = document.querySelector('img')! as HTMLImageElement;
    loadWithSize(img, 1600, 900);
    expect(img.style.objectFit).toBe('contain');
    fireEvent.change(screen.getByLabelText('Zoom'), {
      target: { value: '2' },
    });
    expect(img.style.objectFit).toBe('cover');
  });

  it('abre com o ajuste salvo: pontinhos nas duas abas quando há os dois ajustes', () => {
    renderEditor({
      focusX: 0.3,
      focusY: 0.5,
      scale: 1,
      detailCrop: { x: 0.1, y: 0.1, width: 0.5, height: 0.5 },
    });
    expect(
      screen.getByRole('tab', { name: 'No feed (com ajuste)' }),
    ).toBeVisible();
    expect(
      screen.getByRole('tab', { name: 'Post aberto (com ajuste)' }),
    ).toBeVisible();
    expect(screen.getByLabelText('Zoom')).toHaveValue('1');
  });

  it('arrastar com o DEDO move o foco do feed, mesmo com pointercancel no meio (#1020)', async () => {
    // A sequência do aparelho: o Safari entrega o pointerdown,
    // assume o gesto (pointercancel) e os pointermove de ponteiro
    // nunca chegam — quem tem que mover o foco é o caminho de
    // toque. Sem ele, o arrasto não muda NADA (zoom só pelo
    // slider, formato só pelos chips) e o "Pronto" devolve o
    // ajuste inicial: o salvar nem chama o PATCH.
    const { onDone } = renderEditor();
    const stage = document.querySelector('img')!.parentElement!;
    stubRect(stage, 200, 200);
    fireEvent.pointerDown(stage, {
      pointerId: 1,
      pointerType: 'touch',
      clientX: 100,
      clientY: 100,
    });
    fireEvent.touchStart(stage, {
      changedTouches: [touchPoint(1, 100, 100, stage)],
    });
    fireEvent.touchMove(stage, {
      changedTouches: [touchPoint(1, 150, 100, stage)],
    });
    fireEvent.pointerCancel(stage, { pointerId: 1, pointerType: 'touch' });
    fireEvent.touchEnd(stage, {
      changedTouches: [touchPoint(1, 150, 100, stage)],
    });

    await userEvent.click(screen.getByRole('button', { name: 'Pronto' }));
    expect(onDone).toHaveBeenCalledWith(
      expect.objectContaining({ focusX: 0.25, focusY: 0.5, scale: 1 }),
    );
  });

  it('pinça com dois DEDOS no feed aplica o zoom pelo caminho de toque (#1020)', async () => {
    const { onDone } = renderEditor();
    const stage = document.querySelector('img')!.parentElement!;
    stubRect(stage, 200, 200);
    fireEvent.touchStart(stage, {
      changedTouches: [touchPoint(1, 90, 100, stage)],
    });
    fireEvent.touchStart(stage, {
      changedTouches: [touchPoint(2, 110, 100, stage)],
    });
    // O segundo dedo afasta: a distância vai de 20 para 60px.
    fireEvent.touchMove(stage, {
      changedTouches: [touchPoint(2, 150, 100, stage)],
    });
    fireEvent.touchEnd(stage, {
      changedTouches: [
        touchPoint(1, 90, 100, stage),
        touchPoint(2, 150, 100, stage),
      ],
    });

    await userEvent.click(screen.getByRole('button', { name: 'Pronto' }));
    expect(onDone).toHaveBeenCalledWith(
      expect.objectContaining({ focusX: 0.5, focusY: 0.5, scale: 3 }),
    );
  });

  it('arrastar com o DEDO por dentro do retângulo move o corte, mesmo com pointercancel (#1020)', async () => {
    const initial: ImageFrame = {
      ...IMAGE_FRAME_DEFAULT,
      detailCrop: { x: 0.2, y: 0.2, width: 0.5, height: 0.5 },
    };
    const { onDone } = renderEditor(initial);
    await userEvent.click(screen.getByRole('tab', { name: /post aberto/i }));
    const stage = document.querySelector('img')!.parentElement!;
    stubRect(stage, 400, 400);
    fireEvent.pointerDown(stage, {
      pointerId: 1,
      pointerType: 'touch',
      clientX: 160,
      clientY: 160,
    });
    fireEvent.touchStart(stage, {
      changedTouches: [touchPoint(1, 160, 160, stage)],
    });
    fireEvent.touchMove(stage, {
      changedTouches: [touchPoint(1, 200, 200, stage)],
    });
    fireEvent.pointerCancel(stage, { pointerId: 1, pointerType: 'touch' });
    fireEvent.touchEnd(stage, {
      changedTouches: [touchPoint(1, 200, 200, stage)],
    });

    await userEvent.click(screen.getByRole('button', { name: 'Pronto' }));
    const frame = onDone.mock.calls[0][0] as ImageFrame;
    expect(frame.detailCrop?.x).toBeCloseTo(0.3);
    expect(frame.detailCrop?.y).toBeCloseTo(0.3);
    expect(frame.detailCrop?.width).toBeCloseTo(0.5);
  });

  it('arrastar a ALÇA com o DEDO redimensiona o corte pelo caminho de toque (#1020)', async () => {
    const initial: ImageFrame = {
      ...IMAGE_FRAME_DEFAULT,
      detailCrop: { x: 0.2, y: 0.2, width: 0.5, height: 0.5 },
    };
    const { onDone } = renderEditor(initial);
    await userEvent.click(screen.getByRole('tab', { name: /post aberto/i }));
    const stage = document.querySelector('img')!.parentElement!;
    stubRect(stage, 400, 400);
    const handle = stage.querySelector<HTMLElement>('[data-corner="se"]');
    expect(handle).not.toBeNull();
    // A alça SE mora no canto (0.7, 0.7) do palco = (280, 280)px;
    // o dedo a leva a (320, 320)px = fração (0.8, 0.8).
    fireEvent.touchStart(handle!, {
      changedTouches: [touchPoint(1, 280, 280, handle!)],
    });
    fireEvent.touchMove(handle!, {
      changedTouches: [touchPoint(1, 320, 320, handle!)],
    });
    fireEvent.touchEnd(handle!, {
      changedTouches: [touchPoint(1, 320, 320, handle!)],
    });

    await userEvent.click(screen.getByRole('button', { name: 'Pronto' }));
    const frame = onDone.mock.calls[0][0] as ImageFrame;
    expect(frame.detailCrop?.x).toBeCloseTo(0.2);
    expect(frame.detailCrop?.y).toBeCloseTo(0.2);
    expect(frame.detailCrop?.width).toBeCloseTo(0.6);
    expect(frame.detailCrop?.height).toBeCloseTo(0.6);
  });

  it('Restaurar na aba do post aberto volta ao original (sem corte)', async () => {
    const { onDone } = renderEditor({
      ...IMAGE_FRAME_DEFAULT,
      detailCrop: { x: 0.1, y: 0.1, width: 0.5, height: 0.5 },
    });
    await userEvent.click(screen.getByRole('tab', { name: /post aberto/i }));
    await userEvent.click(screen.getByRole('button', { name: 'Restaurar' }));
    expect(screen.getByRole('tab', { name: 'Post aberto' })).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Pronto' }));
    expect(onDone).toHaveBeenCalledWith(
      expect.objectContaining({ detailCrop: null }),
    );
  });
});
