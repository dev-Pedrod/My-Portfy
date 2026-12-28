import { describe, expect, it } from 'vitest';

import frameEditorStyles from './styles.ts?raw';

/**
 * No celular o editor de foto é uma folha (#1014); com foto alta,
 * o palco do corte passava da viewport e os controles (chips,
 * Restaurar, Pronto) ficavam abaixo da dobra — e a folha só rolava
 * pelos cantos, porque o palco captura o toque inteiro para os
 * gestos (#1020). A guarda: no corte da folha (lteMedium), os
 * palcos têm teto derivado da viewport (dvh), para o editor
 * inteiro caber na área visível sem rolar.
 */
function blockOf(source: string, component: string): string {
  const match = source.match(
    new RegExp(
      `export const ${component} = styled\\.\\w+(<[^>]*>)?` + '`([\\s\\S]*?)`;',
    ),
  );
  if (!match) throw new Error(`bloco de ${component} não encontrado`);
  return match[2];
}

/** Trecho do bloco a partir da media da folha (lteMedium). */
function sheetPart(block: string): string {
  const index = block.lastIndexOf('lteMedium');
  if (index < 0) throw new Error('bloco sem o corte lteMedium');
  return block.slice(index);
}

describe('FrameEditor no celular (#1020)', () => {
  it('o palco do feed encolhe pelo que sobra da viewport (dvh)', () => {
    const sheet = sheetPart(blockOf(frameEditorStyles, 'FeedStage'));
    expect(sheet).toContain('92dvh');
  });

  it('o palco do corte limita a largura pela altura disponível (dvh)', () => {
    const sheet = sheetPart(blockOf(frameEditorStyles, 'CropStage'));
    expect(sheet).toContain('92dvh');
  });

  it('os gestos sobre a foto seguem só do palco (touch-action: none)', () => {
    expect(blockOf(frameEditorStyles, 'FeedStage')).toContain(
      'touch-action: none',
    );
    expect(blockOf(frameEditorStyles, 'CropStage')).toContain(
      'touch-action: none',
    );
  });
});
