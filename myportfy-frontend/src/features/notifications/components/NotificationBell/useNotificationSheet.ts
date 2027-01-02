import { useCallback, useLayoutEffect, useState, type RefObject } from 'react';

type UseNotificationSheetParams = {
  bellRef: RefObject<HTMLButtonElement | null>;
  sheetRef: RefObject<HTMLDivElement | null>;
  open: boolean;
  isMobile: boolean;
};

/**
 * Comportamento da folha de notificações do celular (#608): decide
 * se o painel abre como folha inferior e mede a pontinha pelo
 * centro real do sino que abriu, convertido para a largura do
 * painel. Sino sem retângulo é a instância escondida (topo no
 * celular, barra no desktop): ela não renderiza painel — quem
 * mostra é a instância visível.
 */
export function useNotificationSheet({
  bellRef,
  sheetRef,
  open,
  isMobile,
}: UseNotificationSheetParams) {
  const [tipLeft, setTipLeft] = useState<number | null>(null);
  const [anchorHidden, setAnchorHidden] = useState(false);

  useLayoutEffect(() => {
    if (!open || !isMobile) return;
    const measure = () => {
      const bell = bellRef.current;
      const sheet = sheetRef.current;
      if (!bell || !sheet) return;
      const bellRect = bell.getBoundingClientRect();
      if (bellRect.width === 0) {
        setAnchorHidden(true);
        return;
      }
      const sheetRect = sheet.getBoundingClientRect();
      const center = bellRect.left + bellRect.width / 2 - sheetRect.left;
      const margin = 16;
      setTipLeft(Math.min(Math.max(center, margin), sheetRect.width - margin));
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [open, isMobile, bellRef, sheetRef]);

  const resetSheet = useCallback(() => {
    setTipLeft(null);
    setAnchorHidden(false);
  }, []);

  return { useSheet: open && isMobile && !anchorHidden, tipLeft, resetSheet };
}
