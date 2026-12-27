import styled from 'styled-components';

import type { TagSuggestion } from './suggestions';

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
  padding: 0.4rem;
  list-style: none;
  background: ${({ theme }) => theme.colors.surface};
  border: 1px solid ${({ theme }) => theme.colors.borderCool};
  border-radius: 14px;
  box-shadow: ${({ theme }) => theme.shadows.menu};
  max-height: 18rem;
  overflow: auto;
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

export function SuggestionList({
  items,
  activeIndex,
  onPick,
}: {
  items: TagSuggestion[];
  activeIndex: number;
  onPick: (item: TagSuggestion) => void;
}) {
  if (items.length === 0) return null;
  return (
    <List role="listbox" aria-label="Sugestões">
      {items.map((item, index) => (
        <Item
          key={item.id}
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
      ))}
    </List>
  );
}
