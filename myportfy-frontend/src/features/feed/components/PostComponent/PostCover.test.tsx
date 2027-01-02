import { fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../../../test/render';
import type { Post } from '../../types/post';
import { PostCover } from './PostCover';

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

const postComRecorte: Post = {
  publicId: 'post-7',
  title: 'Post com recorte',
  content: 'Conteúdo',
  imageURL: 'https://exemplo.com/foto.png',
  images: [
    {
      publicId: 'img-1',
      url: 'https://exemplo.com/foto.png',
      position: 0,
    },
  ],
};

describe('PostCover', () => {
  it('não aplica o recorte salvo da capa: a foto sai inteira (#709)', () => {
    const { container } = renderWithProviders(
      <PostCover post={postComRecorte} isDetail={false} onOpen={vi.fn()} />,
    );

    const image = container.querySelector('img');
    expect(image?.style.objectPosition).toBe('');
    expect(image?.style.transform).toBe('');
  });

  it('sem ajuste salvo, a capa segue o comportamento atual (sem estilo inline)', () => {
    const post: Post = {
      ...postComRecorte,
      images: [
        {
          publicId: 'img-1',
          url: 'https://exemplo.com/foto.png',
          position: 0,
        },
      ],
    };
    const { container } = renderWithProviders(
      <PostCover post={post} isDetail={false} onOpen={vi.fn()} />,
    );

    const image = container.querySelector('img');
    expect(image?.style.objectPosition).toBe('');
    expect(image?.style.transform).toBe('');
  });

  it('no detalhe a imagem aparece inteira: o recorte não é aplicado', () => {
    const { container } = renderWithProviders(
      <PostCover post={postComRecorte} isDetail onOpen={vi.fn()} />,
    );

    const image = container.querySelector('img');
    expect(image?.style.objectPosition).toBe('');
    expect(image?.style.transform).toBe('');
  });

  // Ajuste da foto (#1014): com ajuste salvo, a exibição aplica —
  // foco/escala no feed e o corte no post aberto.
  it('no feed aplica o enquadramento salvo (foco e escala) à foto', () => {
    const post: Post = {
      ...postComRecorte,
      images: [
        {
          publicId: 'img-1',
          url: 'https://exemplo.com/foto.png',
          position: 0,
          focusX: 0.25,
          focusY: 0.75,
          scale: 2,
        },
      ],
    };
    const { container } = renderWithProviders(
      <PostCover post={post} isDetail={false} onOpen={vi.fn()} />,
    );

    const image = container.querySelector('img');
    expect(image?.style.objectPosition).toBe('25% 75%');
    expect(image?.style.transform).toBe('scale(2)');
  });

  it('no detalhe com corte salvo, a moldura assume o corte e a foto entra ampliada', () => {
    const post: Post = {
      ...postComRecorte,
      images: [
        {
          publicId: 'img-1',
          url: 'https://exemplo.com/foto.png',
          position: 0,
          detailCropX: 0.25,
          detailCropY: 0.1,
          detailCropWidth: 0.5,
          detailCropHeight: 0.4,
        },
      ],
    };
    const { container } = renderWithProviders(
      <PostCover post={post} isDetail onOpen={vi.fn()} />,
    );

    // Sem a medida da foto, ainda é a foto inteira de hoje.
    const plain = container.querySelector('img');
    expect(plain?.style.width).toBe('');
    loadWithSize(plain!, 1600, 900);

    // Medida a foto (16:9): o corte de 0.5 x 0.4 tem proporção
    // (0.5 * 16/9) / 0.4 ≈ 2.22 e a foto entra em 200% x 250%,
    // deslocada de -50%/-25% — só o retângulo aparece.
    const cropped = container.querySelector('img');
    expect(cropped?.style.width).toBe('200%');
    expect(cropped?.style.height).toBe('250%');
    expect(cropped?.style.left).toBe('-50%');
    expect(cropped?.style.top).toBe('-25%');
    const frame = cropped?.parentElement;
    expect(parseFloat(frame?.style.aspectRatio ?? '')).toBeCloseTo(
      (0.5 * (16 / 9)) / 0.4,
      4,
    );
  });

  it('no detalhe sem corte, medida a foto alta a caixa abraça a proporção sob o teto e centra (#1149)', () => {
    const { container } = renderWithProviders(
      <PostCover post={postComRecorte} isDetail onOpen={vi.fn()} />,
    );

    // Sem a medida da foto, a caixa segue em largura cheia (CSS):
    // não há largura certa para dar antes de conhecer a proporção.
    const before = container.querySelector('img');
    expect(before?.style.width).toBe('');

    // Medida a foto alta (450x1000, proporção 0.45): a caixa assume
    // a largura que a proporção pede sob o teto de 85vh
    // (85 * 0.45 = 38.25vh) e a margem inline automática a centra
    // na moldura — o remate da moldura do corte (#1014).
    loadWithSize(before!, 450, 1000);
    const after = container.querySelector('img');
    expect(after?.style.width).toBe('min(100%, 38.25vh)');
    expect(after?.style.marginInline).toBe('auto');
  });

  // Post embutido (#1065): dentro de um cartão com respiro
  // (interações do perfil), no celular a moldura NÃO é full-bleed
  // — ela ganha a margem da coluna do texto (1.6rem, a do
  // PostContent) e mantém o raio. A regra mora no CSS gerado
  // pelo styled-components; o teste lê as regras da classe da
  // moldura renderizada.
  function regrasDaMoldura(cover: Element): string {
    const estilos = [...document.querySelectorAll('style')]
      .map((style) => style.textContent ?? '')
      .join('\n');
    return [...cover.classList]
      .flatMap(
        (classe) =>
          estilos.match(new RegExp(`\\.${classe}[^{]*\\{[^}]*\\}`, 'g')) ?? [],
      )
      .join('\n');
  }

  it('embutida, a moldura ganha a margem da coluna do texto (#1065)', () => {
    const { container } = renderWithProviders(
      <PostCover
        post={postComRecorte}
        isDetail={false}
        isEmbedded
        onOpen={vi.fn()}
      />,
    );

    const cover = container.querySelector('img')?.parentElement;
    expect(cover).not.toBeNull();
    expect(regrasDaMoldura(cover!)).toContain('margin:1.6rem 1.6rem 0');
  });

  it('sem embutir (feed), a moldura não ganha a margem da coluna (#1065)', () => {
    const { container } = renderWithProviders(
      <PostCover post={postComRecorte} isDetail={false} onOpen={vi.fn()} />,
    );

    const cover = container.querySelector('img')?.parentElement;
    expect(cover).not.toBeNull();
    expect(regrasDaMoldura(cover!)).not.toContain('margin:1.6rem 1.6rem');
  });

  it('post sem imagem não renderiza capa', () => {
    const { container } = renderWithProviders(
      <PostCover
        post={{ title: 'Só texto', content: 'Conteúdo' }}
        isDetail={false}
        onOpen={vi.fn()}
      />,
    );

    expect(container.querySelector('img')).toBeNull();
  });

  it('no palco do PC o corte salvo aparece: a moldura assume o corte e a foto entra ampliada (#1020)', () => {
    const post: Post = {
      ...postComRecorte,
      images: [
        {
          publicId: 'img-1',
          url: 'https://exemplo.com/foto.png',
          position: 0,
          detailCropX: 0.25,
          detailCropY: 0.1,
          detailCropWidth: 0.5,
          detailCropHeight: 0.4,
        },
      ],
    };
    const { container } = renderWithProviders(
      <PostCover
        post={post}
        isDetail
        onOpen={vi.fn()}
        stage
        badge={<span>selo de visualizações</span>}
      />,
    );

    // Sem a medida da foto, ainda é a foto inteira.
    const plain = container.querySelector('img');
    expect(plain?.style.width).toBe('');
    loadWithSize(plain!, 1600, 900);

    // Medida a foto (16:9): só o retângulo do corte aparece, como
    // no detalhe de uma coluna — antes o palco ignorava o corte
    // salvo e mostrava a foto inteira (#1020).
    const cropped = container.querySelector('img');
    expect(cropped?.style.width).toBe('200%');
    expect(cropped?.style.height).toBe('250%');
    expect(cropped?.style.left).toBe('-50%');
    expect(cropped?.style.top).toBe('-25%');
    // A moldura do palco assume a proporção do corte e o selo
    // continua sobre a foto, dentro do bloco que a abraça.
    const hug = cropped?.parentElement?.parentElement;
    expect(
      parseFloat(hug?.style.getPropertyValue('--stage-ratio') ?? ''),
    ).toBeCloseTo((0.5 * (16 / 9)) / 0.4, 4);
    expect(hug?.textContent).toContain('selo de visualizações');
  });

  it('no palco do PC sem corte salvo, a foto entra inteira (#1109)', () => {
    const post: Post = {
      ...postComRecorte,
      images: [
        {
          publicId: 'img-1',
          url: 'https://exemplo.com/foto.png',
          position: 0,
        },
      ],
    };
    const { container } = renderWithProviders(
      <PostCover
        post={post}
        isDetail
        onOpen={vi.fn()}
        stage
        badge={<span>selo de visualizações</span>}
      />,
    );

    const image = container.querySelector('img');
    loadWithSize(image!, 1600, 900);
    expect(image?.style.width).toBe('');
    expect(image?.style.height).toBe('');
    // A moldura abraça a proporção natural da foto.
    const hug = image?.parentElement;
    expect(
      parseFloat(hug?.style.getPropertyValue('--stage-ratio') ?? ''),
    ).toBeCloseTo(1600 / 900, 4);
    expect(hug?.textContent).toContain('selo de visualizações');
  });
});
