import {
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type SyntheticEvent as ReactSyntheticEvent,
} from 'react';
import { FiEye } from 'react-icons/fi';

import * as Styled from './styles';
import * as ViewStyled from './view-count-styles';

/** Formato pt-BR do contador: 999 direto; 1.250 vira "1,2 mil" (trunca, não arredonda). */
export function formatViewCount(count: number): string {
  if (count < 1_000) return String(count);
  const scaled =
    count < 1_000_000
      ? { value: count / 1_000, suffix: ' mil' }
      : { value: count / 1_000_000, suffix: ' mi' };
  const truncated = Math.floor(scaled.value * 10) / 10;
  const text = truncated.toFixed(1).replace('.', ',').replace(/,0$/, '');
  return `${text}${scaled.suffix}`;
}

const HOLD_MS = 450;

/**
 * Contador de visualizações (#622): olhinho + número de pessoas
 * únicas. Desde a #737 não mora mais na barrinha de ações: com foto
 * é o selo sobre a moldura (variant badge); sem foto, a linha
 * própria acima das ações (#745). Não é botão. O tooltip é hover puro no
 * desktop e press-and-hold no celular (~450ms, o tempo da bandeja de
 * reações): balão claro de uma palavra, "Visualizações"; a
 * explicação completa fica no aria-label.
 */
export function ViewCount({
  count,
  variant = 'inline',
}: {
  count: number;
  variant?: 'inline' | 'badge';
}) {
  const [tipVisible, setTipVisible] = useState(false);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelHold = () => {
    if (holdTimer.current) {
      clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
    setTipVisible(false);
  };

  const handlers = {
    'aria-label': `Visualizações: ${count.toLocaleString('pt-BR')}. Pessoas que visualizaram — cada pessoa conta uma vez só.`,
    onMouseEnter: () => setTipVisible(true),
    onMouseLeave: () => setTipVisible(false),
    onPointerDown: (event: ReactPointerEvent) => {
      if (event.pointerType === 'mouse') return;
      holdTimer.current = setTimeout(() => setTipVisible(true), HOLD_MS);
    },
    onPointerUp: cancelHold,
    onPointerCancel: cancelHold,
    onPointerLeave: cancelHold,
    onContextMenu: (event: ReactSyntheticEvent) => event.preventDefault(),
  };

  const tip = (
    <ViewStyled.Tip $visible={tipVisible} aria-hidden="true">
      Visualizações
    </ViewStyled.Tip>
  );

  // Selo sobre a foto (#737): o clique não atravessa para a capa,
  // que abriria o post — segurar para ver o tooltip não é abrir.
  if (variant === 'badge') {
    return (
      <ViewStyled.Badge
        {...handlers}
        onClick={(event: ReactSyntheticEvent) => event.stopPropagation()}
      >
        <FiEye aria-hidden="true" size={16} />
        <ViewStyled.BadgeCount>{formatViewCount(count)}</ViewStyled.BadgeCount>
        {tip}
      </ViewStyled.Badge>
    );
  }

  return (
    <ViewStyled.Wrap {...handlers}>
      <FiEye aria-hidden="true" size={18} />
      <Styled.Count>{formatViewCount(count)}</Styled.Count>
      {tip}
    </ViewStyled.Wrap>
  );
}
