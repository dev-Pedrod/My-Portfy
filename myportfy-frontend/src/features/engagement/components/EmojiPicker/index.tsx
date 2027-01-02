import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { FiSearch, FiX } from 'react-icons/fi';

import { useVisualViewportBox } from '../../../../shared/ui/useVisualViewportBox';
import {
  EMOJI_CATEGORIES,
  searchEmojis,
  type EmojiCatalogEntry,
} from '../../emoji-catalog';
import { useRecentEmojis } from '../../reactions/recents';
import * as Styled from './styles';

/**
 * Picker completo de emojis da reação (#854): componente próprio do
 * produto (na web mobile não há como forçar o teclado em modo
 * emoji). Celular: folha de baixo; desktop: popover ancorado ao
 * botão de reação. Busca insensível a acento; a seção Recentes é a
 * mesma lista local que alimenta a bandeja de acesso rápido.
 * Escolher aplica a reação na hora (otimista) e fecha o picker.
 */
type Props = {
  /** Retângulo do botão de reação, para ancorar o popover desktop. */
  anchorRect: DOMRect | null;
  onPick: (emoji: string) => void;
  onClose: () => void;
};

export const EmojiPicker = ({ anchorRect, onPick, onClose }: Props) => {
  const [query, setQuery] = useState('');
  const recents = useRecentEmojis();

  // No celular, o teclado abre sobre a página sem encolher a
  // viewport de layout — só a visual. Sem acompanhar a área
  // realmente visível, a folha (fixa no rodapé do layout) fica
  // atrás do teclado e a busca some (#889). Os valores só são
  // aplicados na media de celular; o popover desktop não muda.
  const viewportBox = useVisualViewportBox();
  const vvHeight = viewportBox?.height ?? null;
  const vvBottom = viewportBox
    ? Math.max(0, window.innerHeight - viewportBox.height - viewportBox.top)
    : null;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  const results = useMemo(() => searchEmojis(query), [query]);
  const searching = query.trim().length > 0;

  const renderEntries = (items: EmojiCatalogEntry[]) => (
    <Styled.Grid>
      {items.map((item) => (
        <Styled.Cell
          key={item.emoji}
          type="button"
          aria-label={`Reagir com ${item.keywords.split(' ')[0]}`}
          onClick={() => onPick(item.emoji)}
        >
          {item.emoji}
        </Styled.Cell>
      ))}
    </Styled.Grid>
  );

  const renderGlyphs = (items: string[]) => (
    <Styled.Grid>
      {items.map((emoji) => (
        <Styled.Cell
          key={emoji}
          type="button"
          aria-label={`Reagir com ${emoji}`}
          onClick={() => onPick(emoji)}
        >
          {emoji}
        </Styled.Cell>
      ))}
    </Styled.Grid>
  );

  // Popover desktop: acima do botão, alinhado à esquerda dele, sem
  // sair da tela — quando não há altura para o painel acima (post no
  // topo do feed), ele abre abaixo do botão. No celular os valores
  // são ignorados (folha fixa).
  const left = anchorRect
    ? Math.max(8, Math.min(anchorRect.left, window.innerWidth - 348))
    : 8;
  const PANEL_MAX_HEIGHT_PX = 400;
  const opensBelow = anchorRect
    ? anchorRect.top - 8 < PANEL_MAX_HEIGHT_PX
    : false;
  const bottom =
    anchorRect && !opensBelow ? window.innerHeight - anchorRect.top + 8 : null;
  const top = anchorRect && opensBelow ? anchorRect.bottom + 8 : null;

  return createPortal(
    <>
      <Styled.Backdrop onClick={onClose} />
      <Styled.Panel
        $left={left}
        $bottom={bottom}
        $top={top}
        $vvBottom={vvBottom}
        $vvHeight={vvHeight}
        role="dialog"
        aria-modal="true"
        aria-label="Escolher emoji"
      >
        <Styled.Handle aria-hidden="true" />
        <Styled.SearchBar>
          <FiSearch aria-hidden="true" size={18} />
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar emoji"
            aria-label="Buscar emoji"
          />
          <button type="button" aria-label="Fechar" onClick={onClose}>
            <FiX aria-hidden="true" size={18} />
          </button>
        </Styled.SearchBar>
        <Styled.ScrollArea>
          {searching ? (
            <>
              <Styled.SectionTitle>Resultados</Styled.SectionTitle>
              {results.length === 0 ? (
                <Styled.Empty>
                  Nenhum emoji encontrado para “{query}”.
                </Styled.Empty>
              ) : (
                renderEntries(results)
              )}
            </>
          ) : (
            <>
              {recents.length > 0 && (
                <>
                  <Styled.SectionTitle>Recentes</Styled.SectionTitle>
                  {renderGlyphs(recents)}
                </>
              )}
              {EMOJI_CATEGORIES.map((cat) => (
                <div key={cat.id}>
                  <Styled.SectionTitle>{cat.title}</Styled.SectionTitle>
                  {renderEntries(cat.emojis)}
                </div>
              ))}
            </>
          )}
        </Styled.ScrollArea>
      </Styled.Panel>
    </>,
    document.body,
  );
};

export default EmojiPicker;
