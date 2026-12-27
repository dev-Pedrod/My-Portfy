import { useEffect, useRef } from 'react';

import { registerPortfolioView } from '../api/portfolio';

/**
 * Beacon de visualização da página pública do portfólio (#879):
 * com o portfólio carregado e a aba visível, avisa o servidor uma
 * vez por exibição para a visita contar (a leitura da API em si
 * não conta, como nas impressões de post). A unicidade final é do
 * servidor, por (portfólio, visitante); aqui o ref só evita
 * disparo repetido na mesma montagem. Falha de rede é silenciosa
 * e nunca afeta a página.
 */
export function usePortfolioViewBeacon(publicId: string | null) {
  const firedFor = useRef<string | null>(null);

  useEffect(() => {
    if (!publicId || firedFor.current === publicId) return;
    firedFor.current = publicId;

    let cancelled = false;
    const fire = () => {
      if (cancelled) return;
      void registerPortfolioView(publicId).catch(() => undefined);
    };

    // Aba aberta em segundo plano ainda não exibiu a página:
    // espera ficar visível, uma vez.
    if (document.visibilityState === 'hidden') {
      const onVisibilityChange = () => {
        if (document.visibilityState !== 'visible') return;
        document.removeEventListener('visibilitychange', onVisibilityChange);
        fire();
      };
      document.addEventListener('visibilitychange', onVisibilityChange);
      return () => {
        cancelled = true;
        document.removeEventListener('visibilitychange', onVisibilityChange);
      };
    }

    fire();
  }, [publicId]);
}
