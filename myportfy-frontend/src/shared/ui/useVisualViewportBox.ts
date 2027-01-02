import { useEffect, useState } from 'react';

export type VisualViewportBox = { top: number; height: number };

/**
 * Caixa da viewport visual (a área realmente visível). No celular,
 * quando o teclado abre, a viewport visual encolhe e desloca, mas os
 * elementos `position: fixed` continuam referenciados à viewport de
 * layout: um diálogo de tela cheia dimensionado por ela deixa uma
 * faixa da página de trás aparecendo. Quem cobre a tela inteira usa
 * esta caixa (top/height) para acompanhar a área visível.
 */
export function useVisualViewportBox(): VisualViewportBox | undefined {
  const [box, setBox] = useState<VisualViewportBox | undefined>(undefined);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => {
      setBox({ top: viewport.offsetTop, height: viewport.height });
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }, []);

  return box;
}
