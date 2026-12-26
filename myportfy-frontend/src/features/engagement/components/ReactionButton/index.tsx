import {
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { FaRegHeart } from 'react-icons/fa';

import { REACTION_OPTIONS, type ReactionType } from '../../types';
import { ReactionIcon, ReactionTypeIcons } from '../ReactionIcon';
import { useCloseOnOutside } from '../../../../shared/ui/useCloseOnOutside';
import * as Styled from './styles';

/** Reação do clique/toque direto: curtir (coração) é o padrão. */
export const DEFAULT_REACTION: ReactionType = 'LIKE';

const CLOSE_DELAY_MS = 350;
const LONG_PRESS_MS = 450;

type Props = {
  myReaction: ReactionType | null;
  /** Ex.: "Reagir à publicação" ou "Reagir ao comentário". */
  ariaLabel: string;
  reactionCount?: number;
  /** Tipos presentes, exibidos como ícones ao lado do contador. */
  reactionTypes?: ReactionType[];
  /** Mostra o contador dentro do botão (comentários). No post o
   * contador é botão separado de "quem reagiu". */
  showCount?: boolean;
  compact?: boolean;
  disabled?: boolean;
  onToggle: (type: ReactionType) => void;
};

/**
 * Botão de reagir estilo LinkedIn: clique/toque direto aplica a
 * reação padrão (coração) ou remove a atual; passar o mouse, focar
 * pelo teclado ou pressionar e segurar no toque abre a bandeja com
 * os tipos de reação. Sem setinha de expandir.
 */
export const ReactionButton = ({
  myReaction,
  ariaLabel,
  reactionCount = 0,
  reactionTypes,
  showCount = false,
  compact = false,
  disabled = false,
  onToggle,
}: Props) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useCloseOnOutside<HTMLSpanElement>(open, () =>
    setOpen(false),
  );
  const closeTimer = useRef<number | null>(null);
  const longPressTimer = useRef<number | null>(null);
  const suppressClick = useRef(false);
  // Tipo do último ponteiro que tocou o botão (#830): no Safari iOS,
  // o toque dispara mouseenter/foco SINTÉTICOS antes do click — se
  // eles abrirem a bandeja, surge conteúdo novo sob o dedo e o
  // Safari engole o click (o 1º toque só "passa o mouse"; o 2º é que
  // reage). Hover e foco só abrem a bandeja para mouse e teclado;
  // no toque, bandeja é só pelo toque longo.
  const lastPointerType = useRef<string | null>(null);

  const cancelClose = () => {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  };
  const openTray = () => {
    cancelClose();
    setOpen(true);
  };
  const scheduleClose = () => {
    cancelClose();
    // Tolerância para mover o mouse do botão até a bandeja.
    closeTimer.current = window.setTimeout(
      () => setOpen(false),
      CLOSE_DELAY_MS,
    );
  };
  const closeTray = () => {
    cancelClose();
    setOpen(false);
  };

  useEffect(
    () => () => {
      if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
      if (longPressTimer.current !== null)
        window.clearTimeout(longPressTimer.current);
    },
    [],
  );

  const handleBlur = (event: FocusEvent) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      closeTray();
    }
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') closeTray();
  };

  const handlePointerEnter = (event: PointerEvent) => {
    lastPointerType.current = event.pointerType;
    if (event.pointerType === 'mouse') openTray();
  };
  // mouseenter e foco abrem a bandeja — exceto quando são os eventos
  // sintéticos que seguem um toque (#830).
  const openTrayUnlessTouch = () => {
    if (lastPointerType.current !== 'touch') openTray();
  };

  // Toque: pressionar e segurar abre a bandeja sem disparar o clique
  // de curtir ao soltar; toque curto continua curtindo direto.
  const handlePointerDown = (event: PointerEvent) => {
    lastPointerType.current = event.pointerType;
    if (event.pointerType !== 'touch') return;
    suppressClick.current = false;
    longPressTimer.current = window.setTimeout(() => {
      suppressClick.current = true;
      openTray();
    }, LONG_PRESS_MS);
  };
  const cancelLongPress = () => {
    if (longPressTimer.current !== null) {
      window.clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const handleMainClick = () => {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    closeTray();
    onToggle(myReaction ?? DEFAULT_REACTION);
  };

  const handleOptionClick = (type: ReactionType) => {
    closeTray();
    onToggle(type);
  };

  return (
    <Styled.Wrap
      ref={wrapRef}
      onPointerEnter={handlePointerEnter}
      onMouseEnter={openTrayUnlessTouch}
      onMouseLeave={scheduleClose}
      onFocus={openTrayUnlessTouch}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
    >
      <Styled.MainButton
        type="button"
        $compact={compact}
        disabled={disabled}
        aria-pressed={myReaction !== null}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={
          myReaction
            ? `Remover reação, ${reactionCount} reações`
            : `${ariaLabel}, ${reactionCount} reações`
        }
        onClick={handleMainClick}
        onPointerDown={handlePointerDown}
        onPointerUp={cancelLongPress}
        onPointerCancel={cancelLongPress}
        onPointerLeave={cancelLongPress}
        onContextMenu={(event) => {
          // Toque longo não deve abrir o menu do navegador.
          if (suppressClick.current) event.preventDefault();
        }}
      >
        {myReaction ? (
          <ReactionIcon type={myReaction} size={compact ? 15 : 19} />
        ) : (
          <FaRegHeart aria-hidden="true" size={compact ? 15 : 19} />
        )}
        {showCount && reactionCount > 0 && (
          <>
            {' '}
            <ReactionTypeIcons types={reactionTypes} size={13} />{' '}
            {reactionCount}
          </>
        )}
      </Styled.MainButton>
      {open && (
        <Styled.Tray role="menu" aria-label="Tipos de reação">
          {REACTION_OPTIONS.map((option) => (
            <Styled.Option
              key={option.type}
              type="button"
              role="menuitem"
              data-label={option.label}
              aria-label={option.label}
              aria-pressed={myReaction === option.type}
              onClick={() => handleOptionClick(option.type)}
            >
              <ReactionIcon type={option.type} size={20} />
            </Styled.Option>
          ))}
        </Styled.Tray>
      )}
    </Styled.Wrap>
  );
};
