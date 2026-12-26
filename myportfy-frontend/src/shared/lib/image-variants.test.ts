import { describe, expect, it } from 'vitest';

import {
  cloudinarySquareVariant,
  cloudinaryVariant,
  imageSquareSrcSet,
  imageSrcSet,
} from './image-variants';

const BASE =
  'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto:best/v123/myportfy/POST-x.jpg';

describe('image-variants', () => {
  it('troca a largura mantendo formato/qualidade automáticos bons', () => {
    expect(cloudinaryVariant(BASE, 480)).toBe(
      'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto:good,w_480,c_limit/v123/myportfy/POST-x.jpg',
    );
  });

  it('insere transformação quando a URL não tem', () => {
    expect(
      cloudinaryVariant(
        'https://res.cloudinary.com/demo/image/upload/v9/a.png',
        800,
      ),
    ).toContain('/upload/f_auto,q_auto:good,w_800,c_limit/v9/a.png');
  });

  it('gera srcSet ordenado e sem duplicar larguras', () => {
    const srcSet = imageSrcSet(BASE, [1200, 480, 480, 800]);
    expect(srcSet).toContain('w_480,c_limit/v123/myportfy/POST-x.jpg 480w');
    expect(srcSet?.indexOf('480w')).toBeLessThan(srcSet!.indexOf('800w'));
    expect(srcSet?.match(/480w/g)).toHaveLength(1);
  });

  it('qualidade best gera a derivada da visualização cheia (#523)', () => {
    expect(cloudinaryVariant(BASE, 3200, 'best')).toBe(
      'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto:best,w_3200,c_limit/v123/myportfy/POST-x.jpg',
    );
    expect(imageSrcSet(BASE, [2048], 'best')).toContain('q_auto:best');
    expect(imageSrcSet(BASE, [2048])).toContain('q_auto:good');
  });

  it('derivada quadrada do feed recorta 1:1 no provedor (c_fill)', () => {
    expect(cloudinarySquareVariant(BASE, 1080)).toBe(
      'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto:good,w_1080,h_1080,c_fill/v123/myportfy/POST-x.jpg',
    );
    const srcSet = imageSquareSrcSet(BASE, [800, 480]);
    expect(srcSet).toContain(
      'w_480,h_480,c_fill/v123/myportfy/POST-x.jpg 480w',
    );
    expect(srcSet).toContain(
      'w_800,h_800,c_fill/v123/myportfy/POST-x.jpg 800w',
    );
    expect(
      imageSquareSrcSet('https://exemplo.com/foto.png', [480]),
    ).toBeUndefined();
    expect(cloudinarySquareVariant('https://exemplo.com/foto.png', 480)).toBe(
      'https://exemplo.com/foto.png',
    );
  });

  it('URL externa ou vazia não ganha srcSet', () => {
    expect(imageSrcSet('https://exemplo.com/foto.png', [480])).toBeUndefined();
    expect(imageSrcSet(null, [480])).toBeUndefined();
    expect(cloudinaryVariant('https://exemplo.com/foto.png', 480)).toBe(
      'https://exemplo.com/foto.png',
    );
  });
});
