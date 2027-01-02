import {
  useId,
  useRef,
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
/**
 * Altura máxima da lista: quatro opções inteiras (4 × 4.4rem) mais o
 * padding e as bordas, para a última opção visível nunca ficar cortada
 * no meio pela rolagem interna (#1215). 1rem = 10px.
 */
const MAX_LIST_HEIGHT = 186;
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
  max-height: ${MAX_LIST_HEIGHT / 10}rem;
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
  /* Sem min-width 0 e sem quebra, um @ ou nome longo estourava a
     largura da lista e gerava rolagem horizontal, cortando o nome
     (#1215). Quebrar em duas linhas mostra tudo, sem corte. */
  strong {
    font-family: Montserrat, sans-serif;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  span {
    color: ${({ theme }) => theme.colors.textSubtle};
    font-size: 0.9em;
    min-width: 0;
    overflow-wrap: anywhere;
    text-align: right;
  }
`;

type Box = {
  /** Caixa do editor, para a largura e os limites horizontais da lista. */
  left: number;
  width: number;
  /** Linha do caractere # ou @ que abriu a marcação. */
  caretLeft: number;
  caretTop: number;
  caretBottom: number;
};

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

/**
 * Posição (nó + offset) do caractere no índice do texto do editor, na
 * mesma contagem de textBeforeCaret. Quando o índice cai exatamente no
 * fim de um nó de texto e há outro depois (marcação no início de uma
 * linha nova, depois de <br> ou de um bloco), vale o nó seguinte: o fim
 * do nó anterior fica no fim da linha de cima e mediria a linha errada.
 */
function domPositionAt(root: HTMLElement, index: number) {
  let remaining = index;
  let result: { node: Node; offset: number } | null = null;
  const lastText: { node: Text | null } = { node: null };
  const walk = (node: Node): boolean => {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === Node.TEXT_NODE) {
        const length = child.textContent?.length ?? 0;
        if (remaining < length) {
          result = { node: child, offset: remaining };
          return true;
        }
        if (length > 0) lastText.node = child as Text;
        remaining -= length;
      } else if ((child as HTMLElement).tagName === 'BR') {
        // <br> não entra no texto de textBeforeCaret: não conta índice.
        continue;
      } else if (walk(child)) {
        return true;
      }
    }
    return false;
  };
  walk(root);
  if (result) return result;
  // Índice no fim do último texto: mede esse nó, sem caractere depois.
  if (lastText.node)
    return { node: lastText.node, offset: lastText.node.length };
  return { node: root, offset: root.childNodes.length };
}

/** Retângulo do caractere na posição dada; null quando o navegador não mede. */
function caretRect(editable: HTMLElement, index: number) {
  const start = domPositionAt(editable, index);
  const range = document.createRange();
  range.setStart(start.node, start.offset);
  if (
    start.node.nodeType === Node.TEXT_NODE &&
    start.offset < (start.node.textContent?.length ?? 0)
  ) {
    range.setEnd(start.node, start.offset + 1);
  } else {
    range.collapse(true);
  }
  if (typeof range.getBoundingClientRect !== 'function') return null;
  let rect = range.getBoundingClientRect();
  if (rect.height === 0) {
    const rects = range.getClientRects();
    if (rects.length > 0) rect = rects[0];
  }
  if (rect.height === 0) return null;
  return rect;
}

/**
 * Posição do editor e da marcação (# ou @) na viewport, acompanhando
 * digitação, rolagem e teclado (#1179).
 */
function useAnchorBox(
  anchor: RefObject<HTMLElement | null> | undefined,
  editable: RefObject<HTMLElement | null> | undefined,
  caretIndex: number | null | undefined,
  enabled: boolean,
) {
  const [box, setBox] = useState<Box | null>(null);
  useLayoutEffect(() => {
    if (!enabled || !anchor?.current) return;
    const measure = () => {
      const rect = anchor.current!.getBoundingClientRect();
      const caret =
        editable?.current && caretIndex !== null && caretIndex !== undefined
          ? caretRect(editable.current, caretIndex)
          : null;
      const next: Box = {
        left: rect.left,
        width: rect.width,
        caretLeft: caret ? caret.left : rect.left + GAP,
        caretTop: caret ? caret.top : rect.top,
        caretBottom: caret ? caret.bottom : rect.bottom,
      };
      setBox((current) =>
        current &&
        current.left === next.left &&
        current.width === next.width &&
        current.caretLeft === next.caretLeft &&
        current.caretTop === next.caretTop &&
        current.caretBottom === next.caretBottom
          ? current
          : next,
      );
    };
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    document.addEventListener('selectionchange', measure);
    window.visualViewport?.addEventListener('resize', measure);
    window.visualViewport?.addEventListener('scroll', measure);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
      document.removeEventListener('selectionchange', measure);
      window.visualViewport?.removeEventListener('resize', measure);
      window.visualViewport?.removeEventListener('scroll', measure);
    };
  }, [anchor, editable, caretIndex, enabled]);
  return box;
}

/**
 * Onde a lista flutuante fica: acima da linha da marcação por padrão; se o
 * espaço acima não comporta a lista, limita a altura ao espaço
 * disponível; se nem uma opção cabe acima, abre abaixo.
 */
function placeList(box: Box): Floating {
  const view = visibleArea();
  const spaceAbove = box.caretTop - view.top - GAP - EDGE;
  const spaceBelow = view.bottom - box.caretBottom - GAP - EDGE;
  const width = box.width - GAP * 2;
  const viewportWidth = window.visualViewport?.width ?? window.innerWidth;
  // Canto esquerdo alinhado ao # ou @, sem passar da borda da tela.
  const left = Math.max(
    EDGE,
    Math.min(box.caretLeft, viewportWidth - EDGE - width),
  );
  const base = { left, width };
  if (spaceAbove >= MAX_LIST_HEIGHT) {
    return {
      side: 'above',
      style: { ...base, bottom: window.innerHeight - box.caretTop + GAP },
    };
  }
  if (spaceAbove >= MIN_LIST_HEIGHT) {
    return {
      side: 'above',
      style: {
        ...base,
        bottom: window.innerHeight - box.caretTop + GAP,
        maxHeight: Math.max(spaceAbove, MIN_LIST_HEIGHT),
      },
    };
  }
  return {
    side: 'below',
    style: {
      ...base,
      top: box.caretBottom + GAP,
      maxHeight: Math.max(
        Math.min(spaceBelow, MAX_LIST_HEIGHT),
        MIN_LIST_HEIGHT,
      ),
    },
  };
}

/**
 * Lista dos comentários em portal (#1187): sempre abaixo do campo,
 * com a mesma largura e o mesmo recuo de 0.4rem da lista absoluta
 * de antes. Quando a lista inteira não cabe abaixo e há mais espaço
 * acima, abre acima do campo (decisão do João, 2026-12-31).
 */
function placeBelow(box: Box, listHeight: number): Floating {
  const view = visibleArea();
  const width = box.width - GAP * 2;
  const viewportWidth = window.visualViewport?.width ?? window.innerWidth;
  const left = Math.max(
    EDGE,
    Math.min(box.left + GAP, viewportWidth - EDGE - width),
  );
  const base = { left, width };
  const fieldTop = box.caretTop;
  const fieldBottom = box.caretBottom;
  const spaceBelow = view.bottom - fieldBottom - GAP - EDGE;
  const spaceAbove = fieldTop - view.top - GAP - EDGE;
  const height = Math.min(listHeight, MAX_LIST_HEIGHT);
  if (height > spaceBelow && spaceAbove > spaceBelow) {
    return {
      side: 'above',
      style: {
        ...base,
        bottom: window.innerHeight - fieldTop + GAP,
        maxHeight: Math.max(
          Math.min(spaceAbove, MAX_LIST_HEIGHT),
          MIN_LIST_HEIGHT,
        ),
      },
    };
  }
  return {
    side: 'below',
    style: {
      ...base,
      top: fieldBottom + GAP,
      ...(spaceBelow < MAX_LIST_HEIGHT
        ? { maxHeight: Math.max(spaceBelow, MIN_LIST_HEIGHT) }
        : {}),
    },
  };
}

function placeTip(
  box: Box,
  side: 'above' | 'below',
  left: CSSProperties['left'],
): CSSProperties {
  return side === 'above'
    ? { left, bottom: window.innerHeight - box.caretTop + GAP }
    : { left, top: box.caretBottom + GAP };
}

export function SuggestionList({
  items,
  activeIndex,
  onPick,
  anchorRef,
  editableRef,
  caretIndex,
  loading = false,
  listId,
  optionIdPrefix,
  belowAnchorRef,
}: {
  items: TagSuggestion[];
  activeIndex: number;
  onPick: (item: TagSuggestion) => void;
  /** Composer (#1179): lista em portal, ancorada na marcação do editor indicado. */
  anchorRef?: RefObject<HTMLElement | null>;
  /** Campo de conteúdo, onde fica o # ou @ digitado. */
  editableRef?: RefObject<HTMLElement | null>;
  /** Índice do # ou @ no texto do campo. */
  caretIndex?: number | null;
  /** Busca de usuários em andamento: mostra o balão "Carregando". */
  loading?: boolean;
  listId?: string;
  optionIdPrefix?: string;
  /** Comentários (#1187): lista em portal no body, abaixo do campo indicado. */
  belowAnchorRef?: RefObject<HTMLElement | null>;
}) {
  const below = Boolean(belowAnchorRef);
  const floating = Boolean(anchorRef) || below;
  const showLoading = floating && loading && items.length === 0;
  const box = useAnchorBox(
    below ? belowAnchorRef : anchorRef,
    editableRef,
    caretIndex,
    floating && (items.length > 0 || showLoading),
  );
  const listRef = useRef<HTMLUListElement>(null);
  const [listHeight, setListHeight] = useState<number | null>(null);
  // Altura inteira da lista dos comentários (#1187): scrollHeight não
  // muda quando a altura máxima é limitada, então o lado não oscila.
  useLayoutEffect(() => {
    if (!below || !listRef.current) return;
    const height = listRef.current.scrollHeight;
    setListHeight((current) => (current === height ? current : height));
  });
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
  const placement = below
    ? placeBelow(box, listHeight ?? MAX_LIST_HEIGHT)
    : placeList(box);

  if (showLoading) {
    return createPortal(
      <FloatingTip
        role="status"
        aria-live="polite"
        data-side={placement.side}
        style={placeTip(box, placement.side, placement.style.left)}
      >
        <Spinner aria-hidden="true" />
        Carregando
      </FloatingTip>,
      document.body,
    );
  }

  return createPortal(
    <FloatingList
      ref={below ? listRef : undefined}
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
