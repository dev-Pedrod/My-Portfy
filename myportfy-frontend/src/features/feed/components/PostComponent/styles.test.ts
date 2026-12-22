import { describe, expect, it } from 'vitest';

import postCardStyles from './styles.ts?raw';
import postOptionsStyles from './options-styles.ts?raw';
import templateCardStyles from '../../templates/TemplateCard/styles.ts?raw';
import portfolioStyles from '../../portfolio/PortfolioCard/styles.ts?raw';

/**
 * Cards não se movem no hover (#88): nada de translate/scale/shadow no
 * bloco &:hover nos estilos de card de publicação, de template e de
 * projeto do portfólio. Sombra discreta contínua é aceitável.
 */
function hoverBlocks(source: string): string[] {
  return [...source.matchAll(/&:hover[^{]*{([\s\S]*?)}/g)].map((m) => m[1]);
}

describe('card hover (#88)', () => {
  it.each([
    ['post', postCardStyles],
    ['template', templateCardStyles],
    ['portfolio project', portfolioStyles],
  ])('%s card does not move on hover', (_name, source) => {
    for (const block of hoverBlocks(source)) {
      expect(block).not.toMatch(/translate[XY]?\(/);
      expect(block).not.toMatch(/scale\(/);
      expect(block).not.toMatch(/box-shadow/);
    }
  });
});

describe('post cover image', () => {
  it('keeps the 16:9 frame with the image cropped', () => {
    const coverMatch = postCardStyles.match(/aspect-ratio: 16 \/ 9/);
    expect(coverMatch).not.toBeNull();

    const croppedMatch = postCardStyles.match(
      /object-fit:\s*cover|overflow:\s*hidden/,
    );
    expect(croppedMatch).not.toBeNull();
  });
});

describe('post options button', () => {
  it('options button is never absolutely positioned (stays in the author header)', () => {
    const block = postOptionsStyles.match(
      /export const PostOptionsDiv[^`]*`([^`]*)`/,
    )?.[1];

    expect(block).toBeDefined();
    expect(block).not.toContain('absolute');
  });
});

describe('post divider', () => {
  it('keeps a subtle divider under the post content', () => {
    expect(postCardStyles).toContain('border-bottom: 0.3rem solid');
  });
});
