import { describe, expect, it } from 'vitest';

import detailStyles from '../PostDetailModal/styles.ts?raw';
import composerStyles from './styles.ts?raw';

/**
 * O composer também abre de dentro do modal de detalhe do post:
 * com o overlay do composer abaixo do overlay do detalhe
 * (z-index 100), o diálogo de edição nascia escondido e
 * inalcançável sob o detalhe — nenhum clique chegava nele. A
 * jornada da #1014 (editar a partir do post aberto) foi a primeira
 * a expor; esta guarda mantém o composer acima do detalhe e
 * abaixo da faixa 200/201 dos diálogos que abrem de dentro dele.
 */
function zIndexOf(source: string, component: string): number {
  const block = source.match(
    new RegExp(`export const ${component} = styled\\.\\w+\`([\\s\\S]*?)\`;`),
  );
  const zIndex = block?.[1].match(/z-index: (\d+)/);
  if (!zIndex) throw new Error(`z-index de ${component} não encontrado`);
  return Number(zIndex[1]);
}

describe('composer x detalhe do post (#1014)', () => {
  it('o composer nasce acima do overlay do modal de detalhe', () => {
    const detailOverlay = zIndexOf(detailStyles, 'Overlay');
    expect(zIndexOf(composerStyles, 'Overlay')).toBeGreaterThan(detailOverlay);
    expect(zIndexOf(composerStyles, 'ContainerModal')).toBeGreaterThan(
      detailOverlay,
    );
  });

  it('o composer segue abaixo dos diálogos que abrem de dentro dele', () => {
    expect(zIndexOf(composerStyles, 'Overlay')).toBeLessThan(200);
    expect(zIndexOf(composerStyles, 'ContainerModal')).toBeLessThan(200);
  });
});
