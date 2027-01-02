import { describe, expect, it } from 'vitest';

import footerImageStyles from './footer-image-styles.ts?raw';

/**
 * O botão "Ajustar" mora SOBRE a prévia da foto: o fundo dele era
 * `theme.colors.navy`, que no tema escuro é a tinta clara dos
 * títulos (#EEF3F1) — o botão virava uma pílula branca com texto
 * branco, ilegível justamente no escuro (#1020). Controle sobre
 * foto usa os tokens de mídia da casa (fundo navy translúcido e
 * texto branco, iguais nos dois temas), como o botão de remover
 * anexo e os selos do carrossel.
 */
function adjustButtonBlock(source: string): string {
  const match = source.match(
    /export const AdjustImageButton = styled\.button`([\s\S]*?)`;/,
  );
  if (!match) throw new Error('bloco de AdjustImageButton não encontrado');
  return match[1];
}

describe('botão Ajustar sobre a foto (#1020)', () => {
  it('usa os tokens de mídia (fundo sobre foto + texto branco), não o navy do tema', () => {
    const block = adjustButtonBlock(footerImageStyles);
    expect(block).toContain('theme.colors.onMediaBadge');
    expect(block).toContain('theme.colors.onMedia');
    expect(block).not.toContain('theme.colors.navy');
  });
});
