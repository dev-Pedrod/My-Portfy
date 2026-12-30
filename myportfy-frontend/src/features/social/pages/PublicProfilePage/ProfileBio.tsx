import { useLayoutEffect, useRef, useState } from 'react';

import * as Styled from './styles';

const MAX_LINES = 3;
const MORE_LABEL = 'Ver mais';

/**
 * Bio do perfil (#1045): exibe o texto com as quebras dele e, se
 * passar de 3 linhas exibidas, corta o próprio texto com "…" e um
 * "Ver mais" em negrito inline no fim da terceira linha — nada de
 * botão sobre as letras. Clicar expande a bio inteira e o
 * "Ver mais" some. O corte é medido num elemento invisível gêmeo
 * (mesma tipografia e largura), com busca binária pelo maior
 * prefixo que cabe nas 3 linhas já com o sufixo "… Ver mais".
 */
export const ProfileBio = ({ text }: { text: string }) => {
  const [expanded, setExpanded] = useState(false);
  const [cut, setCut] = useState<string | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLParagraphElement>(null);

  useLayoutEffect(() => {
    setExpanded(false);
    setCut(null);
    const wrap = wrapRef.current;
    const measure = measureRef.current;
    if (!wrap || !measure) {
      return;
    }

    const compute = () => {
      const width = wrap.clientWidth;
      if (width === 0) {
        return;
      }
      measure.style.width = `${width}px`;
      const styles = window.getComputedStyle(measure);
      const fontSize = parseFloat(styles.fontSize) || 16;
      const parsedLineHeight = parseFloat(styles.lineHeight);
      const lineHeight = Number.isNaN(parsedLineHeight)
        ? fontSize * 1.5
        : parsedLineHeight;
      const maxHeight = lineHeight * MAX_LINES + 1;

      const fits = (content: string, withMore: boolean) => {
        measure.textContent = '';
        measure.append(document.createTextNode(content));
        if (withMore) {
          measure.append(document.createTextNode('… '));
          const strong = document.createElement('strong');
          strong.textContent = MORE_LABEL;
          measure.append(strong);
        }
        return measure.scrollHeight <= maxHeight;
      };

      if (fits(text, false)) {
        measure.textContent = '';
        setCut(null);
        return;
      }
      // Maior prefixo que, com o sufixo, ainda cabe nas 3 linhas.
      let low = 0;
      let high = text.length;
      while (low < high) {
        const mid = Math.ceil((low + high) / 2);
        if (fits(text.slice(0, mid).trimEnd(), true)) {
          low = mid;
        } else {
          high = mid - 1;
        }
      }
      // O medidor é invisível, mas o texto dele não pode sobrar
      // no DOM (buscas e leitores o enxergariam como bio fantasma).
      measure.textContent = '';
      let prefix = text.slice(0, low).trimEnd();
      // Não cortar no meio da palavra quando há um espaço perto.
      const nextChar = text.charAt(prefix.length);
      if (prefix.length > 0 && nextChar && !/\s/.test(nextChar)) {
        const lastSpace = prefix.lastIndexOf(' ');
        const lastBreak = prefix.lastIndexOf('\n');
        const boundary = Math.max(lastSpace, lastBreak);
        if (boundary > prefix.length * 0.6) {
          prefix = prefix.slice(0, boundary).trimEnd();
        }
      }
      setCut(prefix);
    };

    compute();
    // A fonte web pode trocar a métrica depois do primeiro layout.
    void document.fonts?.ready.then(compute);
    window.addEventListener('resize', compute);
    return () => window.removeEventListener('resize', compute);
  }, [text]);

  return (
    <div ref={wrapRef} style={{ position: 'relative' }}>
      <Styled.BioMeasure ref={measureRef} aria-hidden="true" />
      {expanded || cut === null ? (
        <Styled.Bio>{text}</Styled.Bio>
      ) : (
        <Styled.Bio>
          {cut}
          {'… '}
          <Styled.BioMore type="button" onClick={() => setExpanded(true)}>
            {MORE_LABEL}
          </Styled.BioMore>
        </Styled.Bio>
      )}
    </div>
  );
};
