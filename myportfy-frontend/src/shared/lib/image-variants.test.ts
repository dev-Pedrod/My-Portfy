import { describe, expect, it } from 'vitest';

import { cloudinaryVariant, imageSrcSet } from './image-variants';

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

  it('feed pede a variante normal (c_limit) até 1080, nunca a quadrada (#857)', () => {
    // A derivada quadrada (c_fill) chegaria cortada do provedor e
    // a proporção medida no carregamento seria sempre 1:1 — a
    // regra híbrida da #857 precisa da foto inteira para decidir
    // o encaixe, então o feed usa a mesma variante do detalhe,
    // com teto de 1080.
    expect(cloudinaryVariant(BASE, 1080)).toBe(
      'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto:good,w_1080,c_limit/v123/myportfy/POST-x.jpg',
    );
    expect(cloudinaryVariant(BASE, 1080)).not.toContain('c_fill');
  });

  it('URL externa ou vazia não ganha srcSet', () => {
    expect(imageSrcSet('https://exemplo.com/foto.png', [480])).toBeUndefined();
    expect(imageSrcSet(null, [480])).toBeUndefined();
    expect(cloudinaryVariant('https://exemplo.com/foto.png', 480)).toBe(
      'https://exemplo.com/foto.png',
    );
  });
});
