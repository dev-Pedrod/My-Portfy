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

  it('no feed a moldura do carrossel é o quadrado 1:1 da CSS (sem inline, para a media de desktop da #924 poder vencer); no detalhe, segue a primeira foto (inline)', () => {
    const feed = renderCover();
    // Inline venceria a folha: a moldura do feed foi para a CSS
    // (quadrado na base, abraço da primeira foto no desktop).
    expect(feed.container.querySelector('div')?.style.aspectRatio).toBe('');
    feed.unmount();

    const detail = renderCover(true);
    expect(detail.container.querySelector('div')?.style.aspectRatio).not.toBe(
      '1 / 1',
    );
    expect(detail.container.querySelector('div')?.style.aspectRatio).not.toBe(
      '',
    );
  });

  it('bolinhas: no feed e no detalhe ficam dentro da moldura, sobre a foto (#1148)', () => {
    const feed = renderCover();
    const feedCover = feed.container.querySelector('div')!;
    expect(
      feedCover.contains(screen.getByRole('button', { name: 'Foto 1' })),
    ).toBe(true);
    feed.unmount();

    // Regressão da #1148: no detalhe, as bolinhas desciam para
    // abaixo da foto, fora da moldura (#1037); a decisão do João
    // de 2026-12-29 as quer dentro da foto, no estilo do feed,
    // em todos os lugares.
    const detail = renderCover(true);
    const detailCover = detail.container.querySelector('div')!;
    const dot = screen.getByRole('button', { name: 'Foto 1' });
    expect(detailCover.contains(dot)).toBe(true);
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

  // Regressão da #924 — coberto por estes testes.
  describe('moldura desktop da galeria (#924)', () => {
    /** Simula o carregamento da imagem com as dimensões dadas. */
    function loadWithSize(
      img: HTMLImageElement,
      width: number,
      height: number,
    ) {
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

    /** Declarações da regra de desktop (min-width: 821px) do elemento. */
    function desktopRuleOf(element: HTMLElement): string | null {
      const css = Array.from(document.querySelectorAll('style'))
        .map((tag) => tag.textContent ?? '')
        .join('\n');
      for (const cls of Array.from(element.classList)) {
        const match = new RegExp(
          `@media \\(min-width: ?821px\\)\\{\\.${cls}\\{([^}]*)\\}`,
        ).exec(css);
        if (match) return match[1];
      }
      return null;
    }

    function coverOf(container: HTMLElement): HTMLElement {
      const cover = container.querySelector<HTMLElement>('div');
      expect(cover).not.toBeNull();
      return cover!;
    }

    it('primeira foto larga: a media de desktop abraça a proporção dela na moldura, com teto de 85vh', () => {
      const { container } = renderCover();
      const cover = coverOf(container);
      // Sem a medida da primeira foto, sem regra de desktop.
      expect(desktopRuleOf(cover)).toBeNull();
      const [first] = container.querySelectorAll<HTMLImageElement>('img');
      loadWithSize(first!, 1600, 900);
      const rule = desktopRuleOf(cover);
      expect(rule).not.toBeNull();
      expect(rule).toContain(`aspect-ratio:${1600 / 900}`);
      expect(rule).toContain('max-height:85vh');
    });

    it('a moldura não muda ao navegar: a classe da capa é a mesma na segunda foto', async () => {
      const { container } = renderCover();
      const cover = coverOf(container);
      const [first] = container.querySelectorAll<HTMLImageElement>('img');
      loadWithSize(first!, 1600, 900);
      const classBefore = cover.className;
      await userEvent.click(screen.getByRole('button', { name: 'Foto 2' }));
      expectActiveDot(2);
      // Mesma classe = mesma regra gerada = mesma altura de
      // moldura: navegar não faz o post pular.
      expect(coverOf(container).className).toBe(classBefore);
    });

    it('primeira foto alta (cover): sem abraço — a moldura segue o quadrado', () => {
      const { container } = renderCover();
      const cover = coverOf(container);
      const [first] = container.querySelectorAll<HTMLImageElement>('img');
      loadWithSize(first!, 900, 1600);
      expect(desktopRuleOf(cover)).toBeNull();
    });

    it('no detalhe a moldura segue a primeira foto (inline), sem a regra do feed', () => {
      const { container } = renderCover(true);
      const cover = coverOf(container);
      const [first] = container.querySelectorAll<HTMLImageElement>('img');
      loadWithSize(first!, 1600, 900);
      expect(desktopRuleOf(cover)).toBeNull();
    });
  });

  // Ajuste da foto (#1014): enquadramento por foto no feed e
  // corte por foto no detalhe, com a moldura acompanhando a foto
  // exibida.
  describe('ajuste da foto (#1014)', () => {
    function loadWithSize(
      img: HTMLImageElement,
      width: number,
      height: number,
    ) {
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

    const postAjustado: Post = {
      ...postComTresFotos,
      images: [
        {
          publicId: 'img-1',
          url: 'https://exemplo.com/um.png',
          position: 0,
          focusX: 0.25,
          focusY: 0.75,
          scale: 2,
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
          detailCropX: 0.25,
          detailCropY: 0.1,
          detailCropWidth: 0.5,
          detailCropHeight: 0.4,
        },
      ],
    };

    it('no feed aplica o enquadramento só à foto ajustada', () => {
      const { container } = renderWithProviders(
        <PostCover post={postAjustado} isDetail={false} onOpen={vi.fn()} />,
      );
      const [first, second] = container.querySelectorAll('img');
      expect(first?.style.objectPosition).toBe('25% 75%');
      expect(first?.style.transform).toBe('scale(2)');
      expect(second?.style.objectPosition).toBe('');
      expect(second?.style.transform).toBe('');
    });

    it('no detalhe a moldura acompanha a foto exibida, não a primeira', async () => {
      const { container } = renderWithProviders(
        <PostCover post={postComTresFotos} isDetail onOpen={vi.fn()} />,
      );
      const cover = container.querySelector<HTMLElement>('div');
      const [first, second] = container.querySelectorAll('img');
      loadWithSize(first!, 1600, 900);
      loadWithSize(second!, 900, 1600);
      expect(parseFloat(cover?.style.aspectRatio ?? '')).toBeCloseTo(
        1600 / 900,
        4,
      );

      await userEvent.click(screen.getByRole('button', { name: 'Foto 2' }));
      expect(parseFloat(cover?.style.aspectRatio ?? '')).toBeCloseTo(
        900 / 1600,
        4,
      );
    });

    it('no detalhe a foto com corte entra ampliada no retângulo dela', async () => {
      const { container } = renderWithProviders(
        <PostCover post={postAjustado} isDetail onOpen={vi.fn()} />,
      );
      const cover = container.querySelector<HTMLElement>('div');
      const images = container.querySelectorAll('img');
      loadWithSize(images[2]!, 1600, 900);

      await userEvent.click(screen.getByRole('button', { name: 'Foto 3' }));
      const cropped = container.querySelectorAll('img')[2];
      expect(cropped?.style.width).toBe('200%');
      expect(cropped?.style.left).toBe('-50%');
      // A moldura assume a proporção do corte da foto exibida.
      expect(parseFloat(cover?.style.aspectRatio ?? '')).toBeCloseTo(
        (0.5 * (16 / 9)) / 0.4,
        4,
      );
    });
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

describe('PostCarousel no palco do PC (#1109)', () => {
  function renderStage() {
    return renderWithProviders(
      <PostCover post={postComTresFotos} isDetail onOpen={vi.fn()} stage />,
    );
  }

  it('bolinhas e contador voltam para dentro da foto, no estilo do feed', () => {
    const { container } = renderStage();
    const cover = container.querySelector('div')!;
    expect(cover.contains(screen.getByRole('button', { name: 'Foto 1' }))).toBe(
      true,
    );
    expect(cover.contains(screen.getByText('1/3'))).toBe(true);
    expectActiveDot(1);
  });

  it('setas nas bordas da foto trocam a foto, sem abrir o post', async () => {
    const onOpen = vi.fn();
    renderWithProviders(
      <PostCover post={postComTresFotos} isDetail onOpen={onOpen} stage />,
    );

    // Na primeira foto, só a seta de avançar existe.
    expect(
      screen.queryByRole('button', { name: 'Foto anterior' }),
    ).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Próxima foto' }));
    expectActiveDot(2);
    expect(screen.getByText('2/3')).toBeInTheDocument();
    expect(onOpen).not.toHaveBeenCalled();

    await userEvent.click(
      screen.getByRole('button', { name: 'Foto anterior' }),
    );
    expectActiveDot(1);
  });

  it('no detalhe clássico não há setas: só arrasto e teclado', () => {
    renderCover(true);
    expect(
      screen.queryByRole('button', { name: /foto anterior|próxima foto/i }),
    ).not.toBeInTheDocument();
  });

  it('com corte salvo, o palco mostra só o corte da foto atual (#1020)', () => {
    const post: Post = {
      ...postComTresFotos,
      images: postComTresFotos.images?.map((image, index) =>
        index === 0
          ? {
              ...image,
              detailCropX: 0.25,
              detailCropY: 0.1,
              detailCropWidth: 0.5,
              detailCropHeight: 0.4,
            }
          : image,
      ),
    };
    const { container } = renderWithProviders(
      <PostCover post={post} isDetail onOpen={vi.fn()} stage />,
    );

    const [first] = container.querySelectorAll<HTMLImageElement>('img');
    Object.defineProperty(first!, 'naturalWidth', {
      value: 1600,
      configurable: true,
    });
    Object.defineProperty(first!, 'naturalHeight', {
      value: 900,
      configurable: true,
    });
    fireEvent.load(first!);

    // Antes da correção, o palco ignorava o corte salvo e a foto
    // entrava inteira; agora só o retângulo aparece, ampliado.
    const cropped = container.querySelectorAll<HTMLImageElement>('img')[0];
    expect(cropped?.style.width).toBe('200%');
    expect(cropped?.style.height).toBe('250%');
    expect(cropped?.style.left).toBe('-50%');
    expect(cropped?.style.top).toBe('-25%');
  });
});
