import { describe, expect, it } from 'vitest';

import { darkTheme, theme } from './theme';
import postDetailModalStyles from '../../../features/feed/components/PostDetailModal/styles.ts?raw';

/**
 * Botão de fechar sobre mídia (#922): o disco é claro nos dois
 * temas (fundo sobre foto não inverte), então o glifo precisa ser
 * escuro fixo nos dois. Usar `navy` no glifo quebrava no escuro:
 * lá `navy` é a cor de texto (#EEF3F1) — branco sobre branco e o
 * X sumia no modal de detalhe do post.
 */
describe('media close button colors (#922)', () => {
  it('foreground is the fixed identity navy in both themes', () => {
    expect(theme.colors.mediaCloseForeground).toBe('#101522');
    expect(darkTheme.colors.mediaCloseForeground).toBe('#101522');
  });

  it('background/foreground pair is identical in both themes', () => {
    expect(darkTheme.colors.mediaCloseBackground).toBe(
      theme.colors.mediaCloseBackground,
    );
    expect(darkTheme.colors.mediaCloseForeground).toBe(
      theme.colors.mediaCloseForeground,
    );
  });

  it('post detail close button paints the glyph with the media close foreground', () => {
    expect(postDetailModalStyles).toContain(
      'background: ${theme.colors.mediaCloseBackground}',
    );
    expect(postDetailModalStyles).toContain(
      'color: ${theme.colors.mediaCloseForeground}',
    );
  });
});
