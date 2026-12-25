import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../../../test/render';
import type { Post } from '../../types/post';
import { PostCover } from './PostCover';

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
      imageFocusX: 0.25,
      imageFocusY: 0.75,
      imageScale: 2,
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
          imageFocusX: 0.5,
          imageFocusY: 0.5,
          imageScale: 1,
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
});
