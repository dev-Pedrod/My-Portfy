import {
  createContext,
  useContext,
  useEffect,
  useRef,
  type ReactNode,
} from 'react';

import { markPostViewed } from './tracker';

/**
 * Observação de impressões de uma lista de posts (#622).
 *
 * Um IntersectionObserver por lista (o provider), nunca por card.
 * Um post conta como visto quando ≥50% do card está visível OU o
 * card cobre ≥50% da altura da viewport (post alto no celular nunca
 * chega a 50% de si mesmo), por 1 segundo contínuo, com a aba
 * visível e sem modal por cima. Saiu da tela, o cronômetro zera.
 * Marcar visto não dispara render: o estado vive fora do React.
 */

type RegisterCard = (element: HTMLElement | null, publicId?: string) => void;

const ImpressionsContext = createContext<RegisterCard | null>(null);

const DWELL_MS = 1_000;
const HOLD_CHECK_MS = 500;
// rootMargin desconta a navbar fixa do topo.
const ROOT_MARGIN = '-64px 0px 0px 0px';
const THRESHOLDS = Array.from({ length: 21 }, (_, i) => i / 20);

function meetsCriteria(entry: IntersectionObserverEntry): boolean {
  if (!entry.isIntersecting) return false;
  if (entry.intersectionRatio >= 0.5) return true;
  return entry.intersectionRect.height >= window.innerHeight * 0.5;
}

function blockedByOverlay(): boolean {
  if (document.visibilityState !== 'visible') return true;
  return document.querySelector('[role="dialog"]') !== null;
}

export function ImpressionsProvider({ children }: { children: ReactNode }) {
  const timers = useRef(new Map<HTMLElement, ReturnType<typeof setTimeout>>());
  const ids = useRef(new Map<HTMLElement, string>());
  const byId = useRef(new Map<string, HTMLElement>());
  const observer = useRef<IntersectionObserver | null>(null);

  useEffect(() => {
    const map = timers.current;
    return () => {
      observer.current?.disconnect();
      observer.current = null;
      map.forEach((timer) => clearTimeout(timer));
      map.clear();
    };
  }, []);

  const register: RegisterCard = (element, publicId) => {
    if (!publicId) return;
    // Sem IntersectionObserver (ambiente sem suporte), o tracker
    // desliga em silêncio: o feed não depende dele para funcionar.
    if (typeof IntersectionObserver === 'undefined') return;
    if (!element) {
      // Desregistro (desmontagem): para o cronômetro e solta o alvo.
      const target = byId.current.get(publicId);
      if (target) {
        const timer = timers.current.get(target);
        if (timer) clearTimeout(timer);
        timers.current.delete(target);
        observer.current?.unobserve(target);
        ids.current.delete(target);
        byId.current.delete(publicId);
      }
      return;
    }
    observer.current ??= new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const target = entry.target as HTMLElement;
          const id = ids.current.get(target);
          if (!id) continue;
          const existing = timers.current.get(target);
          if (meetsCriteria(entry)) {
            if (existing) continue;
            const tick = () => {
              if (blockedByOverlay()) {
                timers.current.set(target, setTimeout(tick, HOLD_CHECK_MS));
                return;
              }
              timers.current.delete(target);
              observer.current?.unobserve(target);
              ids.current.delete(target);
              byId.current.delete(id);
              markPostViewed(id);
            };
            timers.current.set(target, setTimeout(tick, DWELL_MS));
          } else if (existing) {
            clearTimeout(existing);
            timers.current.delete(target);
          }
        }
      },
      { rootMargin: ROOT_MARGIN, threshold: THRESHOLDS },
    );
    ids.current.set(element, publicId);
    byId.current.set(publicId, element);
    observer.current.observe(element);
  };

  return (
    <ImpressionsContext.Provider value={register}>
      {children}
    </ImpressionsContext.Provider>
  );
}

/** Registro de card para o tracker da lista; null fora de lista rastreada. */
export function useImpressionRegister(): RegisterCard | null {
  return useContext(ImpressionsContext);
}
