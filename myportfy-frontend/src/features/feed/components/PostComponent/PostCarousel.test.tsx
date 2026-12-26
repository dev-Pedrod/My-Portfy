import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../../../test/render';
import type { Post } from '../../types/post';
import { swipeDirection } from './PostCarousel';
import { PostCover } from './PostCover';

const postComTresFotos: Post = {
  publicId: 'post-7',
  title: 'Post com galeria',
  content: 'Conteúdo',
  imageURL: 'https://exemplo.com/um.png',
  images: [
    {
      publicId: 'img-1',
      url: 'https://exemplo.com/um.png',
      position: 0,
    },
    {
      publicId: 'img-2',
      url: 'https://exemplo.com/dois.png',
      position: 1,
    },
    {
      publicId: 'img-3',
      url: 'https://exemplo.com/tres.png',
      position: 2,
    },
  ],
};

function renderCover(isDetail = false, onOpen = vi.fn()) {
  return renderWithProviders(
    <PostCover post={postComTresFotos} isDetail={isDetail} onOpen={onOpen} />,
  );
}

/** A bolinha ativa é a da foto atual (aria-current). */
function expectActiveDot(n: number) {
  expect(screen.getByRole('button', { name: `Foto ${n}` })).toHaveAttribute(
    'aria-current',
    'true',
  );
}

describe('PostCarousel (#560)', () => {
  // Regressão da #705 — coberto por este teste (auditoria #734).
  it('mostra uma foto por vez com bolinhas de posição clicáveis, sem setas', async () => {
    renderCover();

    expectActiveDot(1);
    expect(
      screen.queryByRole('button', { name: /foto anterior|próxima foto/i }),
    ).not.toBeInTheDocument();
    // O selo numérico permanece junto das bolinhas (mais intuitivo).
    expect(screen.getByText('1/3')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Foto 2' }));
    expectActiveDot(2);
    expect(screen.getByText('2/3')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Foto 3' }));
    expectActiveDot(3);
    expect(screen.getByText('3/3')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Foto 1' }));
    expectActiveDot(1);
  });

  it('no feed a moldura do carrossel é o quadrado 1:1; no detalhe, segue a primeira foto', () => {
    const feed = renderCover();
    expect(feed.container.querySelector('div')?.style.aspectRatio).toBe(
      '1 / 1',
    );
    feed.unmount();

    const detail = renderCover(true);
    expect(detail.container.querySelector('div')?.style.aspectRatio).not.toBe(
      '1 / 1',
    );
  });

  it('não aplica o recorte salvo de nenhuma foto (#709)', async () => {
    const { container } = renderCover();
    const images = container.querySelectorAll('img');

    expect(images[0]?.style.objectPosition).toBe('');
    expect(images[0]?.style.transform).toBe('');
    expect(images[1]?.style.objectPosition).toBe('');
    expect(images[1]?.style.transform).toBe('');
  });

  it('tocar sem arrastar abre o post; as bolinhas não abrem', async () => {
    const onOpen = vi.fn();
    renderCover(false, onOpen);

    await userEvent.click(screen.getByRole('button', { name: 'Foto 2' }));
    expect(onOpen).not.toHaveBeenCalled();

    const viewport = screen.getByRole('button', {
      name: /abrir publicação/i,
    });
    fireEvent.click(viewport);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('arrastar para o lado passa a foto e não abre o post', () => {
    const onOpen = vi.fn();
    renderCover(false, onOpen);
    const viewport = screen.getByRole('button', {
      name: /abrir publicação/i,
    });

    fireEvent.pointerDown(viewport, { pointerId: 3, clientX: 300 });
    fireEvent.pointerMove(viewport, { pointerId: 3, clientX: 180 });
    fireEvent.pointerUp(viewport, { pointerId: 3, clientX: 180 });
    fireEvent.click(viewport);

    expectActiveDot(2);
    expect(onOpen).not.toHaveBeenCalled();
  });

  // Regressão da #726 — coberto por este teste (auditoria #734).
  it('arrasto rápido decide pelo deslocamento do pointerup, não pelo último move renderizado', () => {
    renderCover();
    const viewport = screen.getByRole('button', {
      name: /abrir publicação/i,
    });
    Object.defineProperty(viewport, 'clientWidth', {
      value: 400,
      configurable: true,
    });

    // O último pointermove renderizado foi curto (10px); o gesto
    // termina em 200px no pointerup, sem novo move — a troca tem
    // que acontecer pelo deslocamento final do próprio evento.
    fireEvent.pointerDown(viewport, { pointerId: 5, clientX: 300 });
    fireEvent.pointerMove(viewport, { pointerId: 5, clientX: 290 });
    fireEvent.pointerUp(viewport, { pointerId: 5, clientX: 100 });

    expectActiveDot(2);
  });

  it('arrastar na primeira foto para a direita tem resistência e não volta foto', () => {
    renderCover();
    const viewport = screen.getByRole('button', {
      name: /abrir publicação/i,
    });

    fireEvent.pointerDown(viewport, { pointerId: 4, clientX: 100 });
    fireEvent.pointerMove(viewport, { pointerId: 4, clientX: 400 });
    fireEvent.pointerUp(viewport, { pointerId: 4, clientX: 400 });

    expectActiveDot(1);
  });

  it('no detalhe navega igual, sem abrir nada ao tocar', async () => {
    const onOpen = vi.fn();
    renderCover(true, onOpen);

    expectActiveDot(1);
    await userEvent.click(screen.getByRole('button', { name: 'Foto 2' }));
    expectActiveDot(2);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('no detalhe, a foto com ajuste salvo também sai inteira (#709)', () => {
    const { container } = renderCover(true);
    const images = container.querySelectorAll('img');

    expect(images[0]?.style.objectPosition).toBe('');
    expect(images[0]?.style.transform).toBe('');
  });

  // Regressão da #845 — coberto por este teste.
  it('arrastar 30% da largura já passa a foto, sem precisar de velocidade', () => {
    renderCover();
    const viewport = screen.getByRole('button', {
      name: /abrir publicação/i,
    });
    Object.defineProperty(viewport, 'clientWidth', {
      value: 400,
      configurable: true,
    });

    fireEvent.pointerDown(viewport, { pointerId: 7, clientX: 300 });
    fireEvent.pointerMove(viewport, { pointerId: 7, clientX: 180 });
    fireEvent.pointerUp(viewport, { pointerId: 7, clientX: 180 });

    expectActiveDot(2);
  });

  // Regressão da #845 — coberto por este teste.
  it('gesto assumido pelo navegador (pointercancel) não troca a foto', () => {
    renderCover();
    const viewport = screen.getByRole('button', {
      name: /abrir publicação/i,
    });
    Object.defineProperty(viewport, 'clientWidth', {
      value: 400,
      configurable: true,
    });

    // Arrasto longo (60%) interrompido pela rolagem vertical da
    // página: quem decide é o navegador, não o soltar do usuário.
    fireEvent.pointerDown(viewport, { pointerId: 9, clientX: 300 });
    fireEvent.pointerMove(viewport, { pointerId: 9, clientX: 60 });
    fireEvent.pointerCancel(viewport, { pointerId: 9, clientX: 60 });

    expectActiveDot(1);
  });
});

// Regressão da #845 — a decisão do arrasto ao soltar, isolada do
// componente: distância, velocidade e direção combinadas.
describe('swipeDirection (#845)', () => {
  const width = 400;

  it('arrasto de 30% da largura troca mesmo sem velocidade', () => {
    expect(swipeDirection(-120, 0, width)).toBe(1);
    expect(swipeDirection(120, 0, width)).toBe(-1);
  });

  it('arrasto de exatamente 25% troca; abaixo disso e lento, fica', () => {
    expect(swipeDirection(-100, 0, width)).toBe(1);
    expect(swipeDirection(-40, -0.1, width)).toBe(0);
    expect(swipeDirection(40, 0.1, width)).toBe(0);
  });

  it('flick rápido troca mesmo abaixo do limiar de distância', () => {
    expect(swipeDirection(-40, -0.8, width)).toBe(1);
    expect(swipeDirection(40, 0.9, width)).toBe(-1);
  });

  it('flick contra a direção do arrasto não troca', () => {
    expect(swipeDirection(-40, 0.9, width)).toBe(0);
    expect(swipeDirection(40, -0.9, width)).toBe(0);
  });

  it('um gesto nunca pula duas fotos, nem com arrasto e flick fortes', () => {
    expect(swipeDirection(-900, -3, width)).toBe(1);
    expect(swipeDirection(900, 3, width)).toBe(-1);
  });
});
