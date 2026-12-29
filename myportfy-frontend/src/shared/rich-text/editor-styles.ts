import styled, { css } from 'styled-components';

export const Wrap = styled.div<{ $plain?: boolean }>`
  position: relative;
  ${(props) =>
    props.$plain
      ? 'background: transparent;'
      : `border: 1px solid ${props.theme.colors.borderCool};
  border-radius: 12px;
  background: ${props.theme.colors.surface};
  &:focus-within { border-color: ${props.theme.colors.mintStrong}; box-shadow: 0 0 0 3px ${props.theme.colors.focusMintRing}; }`}
`;

export const Toolbar = styled.div<{ $plain?: boolean }>`
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
  padding: 6px;
  ${(props) =>
    props.$plain
      ? // No composer a barra vai EM CIMA do texto, colada na linha
        // do título e sem traço de divisão (#1042).
        `padding: 6px 0;`
      : `border-bottom: 1px solid ${props.theme.colors.borderSoft};
  border-radius: 12px 12px 0 0;
  background: ${props.theme.colors.background};`}
`;

/**
 * Contador de caracteres do composer (#1042): canto inferior
 * direito da área de texto, sobreposto, sem margem extra.
 */
export const CharCounter = styled.span`
  position: absolute;
  right: 2px;
  bottom: 0;
  font-size: 1.2rem;
  line-height: 1.4;
  color: ${({ theme }) => theme.colors.textMuted};
  pointer-events: none;
`;

export const ToolButton = styled.button`
  ${({ theme }) => css`
    min-width: 36px;
    min-height: 36px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: 0;
    border-radius: 8px;
    background: transparent;
    color: ${theme.colors.text};
    font: inherit;
    font-size: 0.85rem;
    font-weight: 700;
    cursor: pointer;
    &:hover,
    &:focus-visible {
      background: ${theme.colors.mint};
      outline: none;
    }
  `}
`;

export const Editable = styled.div<{ $rows?: number }>`
  min-height: ${(props) => (props.$rows ?? 4) * 1.45}em;
  padding: 12px;
  color: ${({ theme }) => theme.colors.slate};
  line-height: 1.5;
  overflow-wrap: anywhere;
  outline: none;
  &:empty::before {
    content: attr(data-placeholder);
    color: ${({ theme }) => theme.colors.placeholder};
    pointer-events: none;
  }
  p,
  ul,
  ol,
  blockquote {
    margin: 0 0 0.6em;
  }
  h3 {
    font-size: 1.15em;
    margin: 0.7em 0 0.35em;
  }
  h4 {
    font-size: 1.02em;
    margin: 0.7em 0 0.35em;
  }
  ul,
  ol {
    padding-left: 1.4em;
  }
  blockquote {
    border-left: 3px solid ${({ theme }) => theme.colors.mintStrong};
    padding-left: 0.8em;
  }
  a {
    color: ${({ theme }) => theme.colors.mintDark};
  }
  .tag-chip {
    color: ${({ theme }) => theme.colors.mintDark};
    background: ${({ theme }) => theme.colors.mintHighlight};
    border-radius: 6px;
    padding: 0 4px;
    font-weight: 600;
    white-space: nowrap;
  }
`;
