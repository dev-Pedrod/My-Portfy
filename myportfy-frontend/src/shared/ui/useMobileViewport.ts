import { useEffect, useState } from 'react';

/** Mesmo breakpoint do tema (`theme.media.lteMedium`). */
const MOBILE_QUERY = '(max-width: 768px)';

function matchesMobile(query: string) {
  return typeof window.matchMedia === 'function'
    ? window.matchMedia(query).matches
    : false;
}

/**
 * Diz se a viewport casa com a consulta, reagindo a resize. Sem
 * `matchMedia` (ambiente de teste antigo), assume que não casa.
 * A consulta padrão é o breakpoint de celular do tema; telas com
 * corte de layout próprio (o feed, 820px) passam a consulta delas.
 */
export function useMobileViewport(query: string = MOBILE_QUERY) {
  const [mobile, setMobile] = useState(() => matchesMobile(query));

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mediaQuery = window.matchMedia(query);
    const onChange = () => setMobile(mediaQuery.matches);
    onChange();
    mediaQuery.addEventListener('change', onChange);
    return () => mediaQuery.removeEventListener('change', onChange);
  }, [query]);

  return mobile;
}
