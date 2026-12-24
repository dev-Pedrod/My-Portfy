import { useEffect, useState } from 'react';

/** Mesmo breakpoint do tema (`theme.media.lteMedium`). */
const MOBILE_QUERY = '(max-width: 768px)';

function matchesMobile() {
  return typeof window.matchMedia === 'function'
    ? window.matchMedia(MOBILE_QUERY).matches
    : false;
}

/**
 * Diz se a viewport está no tamanho de celular, reagindo a resize.
 * Sem `matchMedia` (ambiente de teste antigo), assume desktop.
 */
export function useMobileViewport() {
  const [mobile, setMobile] = useState(matchesMobile);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia(MOBILE_QUERY);
    const onChange = () => setMobile(query.matches);
    onChange();
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  return mobile;
}
