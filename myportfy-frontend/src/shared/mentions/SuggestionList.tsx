import {
  useId,
  useLayoutEffect,
  useState,
  type CSSProperties,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import styled, { css } from 'styled-components';

import type { TagSuggestion } from './suggestions';

const GAP = 4;
const EDGE = 8;
/** Altura máxima da lista (18rem, 1rem = 10px). */
const MAX_LIST_HEIGHT = 180;
/** Uma opção (4.4rem) mais o padding e a borda da lista. */
const MIN_LIST_HEIGHT = 54;
/** Acima do modal do composer (111) e abaixo dos diálogos que abrem dele (200). */
const FLOATING_Z_INDEX = 150;

const listStyle = css`
  padding: 0.4rem;
  list-style: none;
  background: ${({ theme }) => theme.colors.surface};
  border: 1px solid ${({ theme }) => theme.colors.borderCool};
  border-radius: 14px;
  box-shadow: ${({ theme }) => theme.shadows.menu};
  max-height: 18rem;
  overflow: auto;
`;

/* Lista dos comentários: absoluta abaixo do campo. */
const List = styled.ul`
  /* Absoluto sobre o conteúdo abaixo do editor (linha de imagem,
     botões do modal): em fluxo normal a lista empurrava o modal e
     ficava fora da área visível ao editar publicação com imagem.
     O Wrap do editor não tem overflow hidden, então não clipa. */
  position: absolute;
  left: 0.4rem;
  right: 0.4rem;
  top: calc(100% + 0.4rem);
  z-index: 60;
  margin: 0;
  ${listStyle}
`;

/* Lista do composer (#1179): portal no body, posição fixa acima do
   editor, fora do overflow do modal que cortava a lista abaixo. */
const FloatingList = styled.ul`
  position: fixed;
  z-index: ${FLOATING_Z_INDEX};
  margin: 0;
  ${listStyle}
`;

const FloatingTip = styled.div`
  position: fixed;
  z-index: ${FLOATING_Z_INDEX};
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.6rem 1rem;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: 1rem;
  background: ${({ theme }) => theme.colors.surface};
  box-shadow: ${({ theme }) => theme.shadows.cardHover};
  color: ${({ theme }) => theme.colors.navy};
  font-size: 1.3rem;
  font-weight: ${({ theme }) => theme.font.weight.bold};
  white-space: nowrap;
  pointer-events: none;
`;

const Spinner = styled.span`
  width: 1.2rem;
  height: 1.2rem;
  flex: none;
  border-radius: 50%;
  border: 0.2rem solid ${({ theme }) => theme.colors.mint};
  border-top-color: ${({ theme }) => theme.colors.mintDark};
  animation: suggestion-spin 0.8s linear infinite;
  @keyframes suggestion-spin {
    to {
      transform: rotate(360deg);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const Item = styled.li<{ $active: boolean }>`
  display: flex;
  justify-content: space-between;
  gap: 1.2rem;
  min-height: 4.4rem;
  align-items: center;
  padding: 0.6rem 1rem;
  border-radius: 10px;
  cursor: pointer;
  color: ${({ theme }) => theme.colors.text};
  background: ${(props) => (props.$active ? props.theme.colors.mint : 'transparent')};
  strong {
    font-family: Montserrat, sans-serif;
  }
  span {
    color: ${({ theme }) => theme.colors.textSubtle};
    font-size: 0.9em;
  }
`;

type Box = { left: number; width: number; top: number; bottom: number };

type Floating = {
  side: 'above' | 'below';
  style: CSSProperties;
};

/** Área visível, já descontando o teclado do celular. */
function visibleArea() {
  const viewport = window.visualViewport;
  if (!viewport) {
    return { top: 0, bottom: window.innerHeight };
  }
  return {
    top: viewport.offsetTop,
    bottom: viewport.offsetTop + viewport.height,
  };
}

/** Posição do editor na viewport, acompanhando rolagem e teclado. */
function useAnchorBox(
  anchor: RefObject<HTMLElement | null> | undefined,
  enabled: boolean,
) {
  const [box, setBox] = useState<Box | null>(null);
  useLayoutEffect(() => {
    if (!enabled || !anchor?.current) return;
    const measure = () => {
      const rect = anchor.current!.getBoundingClientRect();
      setBox((current) =>
        current &&
        current.left === rect.left &&
        current.width === rect.width &&
        current.top === rect.top &&
        current.bottom === rect.bottom
          ? current
          : {
              left: rect.left,
              width: rect.width,
              top: rect.top,
              bottom: rect.bottom,
            },
      );
    };
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    window.visualViewport?.addEventListener('resize', measure);
    window.visualViewport?.addEventListener('scroll', measure);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
      window.visualViewport?.removeEventListener('resize', measure);
      window.visualViewport?.removeEventListener('scroll', measure);
    };
  }, [anchor, enabled]);
  return box;
}

/**
 * Onde a lista flutuante fica: acima do editor por padrão; se o
 * espaço acima não comporta a lista, limita a altura ao espaço
 * disponível; se nem uma opção cabe acima, abre abaixo.
 */
function placeList(box: Box): Floating {
  const view = visibleArea();
  const spaceAbove = box.top - view.top - GAP - EDGE;
  const spaceBelow = view.bottom - box.bottom - GAP - EDGE;
  const base = { left: box.left + GAP, width: box.width - GAP * 2 };
  if (spaceAbove >= MAX_LIST_HEIGHT) {
    return {
      side: 'above',
      style: { ...base, bottom: window.innerHeight - box.top + GAP },
    };
  }
  if (spaceAbove >= MIN_LIST_HEIGHT) {
    return {
      side: 'above',
      style: {
        ...base,
        bottom: window.innerHeight - box.top + GAP,
        maxHeight: Math.max(spaceAbove, MIN_LIST_HEIGHT),
      },
    };
  }
  return {
    side: 'below',
    style: {
      ...base,
      top: box.bottom + GAP,
      maxHeight: Math.max(
        Math.min(spaceBelow, MAX_LIST_HEIGHT),
        MIN_LIST_HEIGHT,
      ),
    },
  };
}

function placeTip(box: Box, side: 'above' | 'below'): CSSProperties {
  return side === 'above'
    ? { left: box.left + GAP, bottom: window.innerHeight - box.top + GAP }
    : { left: box.left + GAP, top: box.bottom + GAP };
}

export function SuggestionList({
  items,
  activeIndex,
  onPick,
  anchorRef,
  loading = false,
  listId,
  optionIdPrefix,
}: {
  items: TagSuggestion[];
  activeIndex: number;
  onPick: (item: TagSuggestion) => void;
  /** Composer (#1179): lista em portal, acima do editor indicado. */
  anchorRef?: RefObject<HTMLElement | null>;
  /** Busca de usuários em andamento: mostra o balão "Carregando". */
  loading?: boolean;
  listId?: string;
  optionIdPrefix?: string;
}) {
  const floating = Boolean(anchorRef);
  const showLoading = floating && loading && items.length === 0;
  const box = useAnchorBox(
    anchorRef,
    floating && (items.length > 0 || showLoading),
  );
  const fallbackId = useId();
  const prefix = optionIdPrefix ?? fallbackId;

  const options = items.map((item, index) => (
    <Item
      key={item.id}
      id={optionIdPrefix ? prefix + '-' + index : undefined}
      role="option"
      aria-selected={index === activeIndex}
      $active={index === activeIndex}
      onMouseDown={(event) => {
        event.preventDefault();
        onPick(item);
      }}
    >
      <strong>{item.label}</strong>
      {item.sublabel && <span>{item.sublabel}</span>}
    </Item>
  ));

  if (!floating) {
    if (items.length === 0) return null;
    return (
      <List role="listbox" aria-label="Sugestões" id={listId}>
        {options}
      </List>
    );
  }

  if (items.length === 0 && !showLoading) return null;
  if (!box) return null;
  const placement = placeList(box);

  if (showLoading) {
    return createPortal(
      <FloatingTip
        role="status"
        aria-live="polite"
        data-side={placement.side}
        style={placeTip(box, placement.side)}
      >
        <Spinner aria-hidden="true" />
        Carregando
      </FloatingTip>,
      document.body,
    );
  }

  return createPortal(
    <FloatingList
      role="listbox"
      aria-label="Sugestões"
      id={listId}
      data-side={placement.side}
      style={placement.style}
    >
      {options}
    </FloatingList>,
    document.body,
  );
}
