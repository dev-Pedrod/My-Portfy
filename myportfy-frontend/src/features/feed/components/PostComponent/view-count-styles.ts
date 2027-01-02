import styled, { css } from 'styled-components';

export const Wrap = styled.span`
  ${({ theme }) => css`
    position: relative;
    display: inline-flex;
    min-height: 4rem;
    align-items: center;
    gap: 0.5rem;
    padding: 0 1rem;
    color: ${theme.colors.textMuted};
    cursor: default;
    user-select: none;
    -webkit-touch-callout: none;
  `}
`;

export const Tip = styled.span<{ $visible: boolean }>`
  ${({ theme, $visible }) => css`
    position: absolute;
    bottom: calc(100% + 0.4rem);
    /* Alinhado à borda direita da âncora, crescendo para a
       esquerda: as duas âncoras (selo no canto da moldura e a
       linha própria à direita) moram na borda direita, e o balão
       centralizado vazava e era cortado pela moldura/tela. */
    right: 0;
    padding: 0.6rem 1rem;
    border: 1px solid ${theme.colors.border};
    border-radius: 1rem;
    background: ${theme.colors.surface};
    box-shadow: ${theme.shadows.cardHover};
    color: ${theme.colors.navy};
    font-size: 1.3rem;
    font-weight: ${theme.font.weight.bold};
    white-space: nowrap;
    pointer-events: none;
    opacity: ${$visible ? 1 : 0};
    visibility: ${$visible ? 'visible' : 'hidden'};
    transition:
      opacity 0.15s ease,
      visibility 0.15s ease;
    z-index: 5;
  `}
`;

/**
 * Selo do contador sobre a foto (#737): pílula escura no canto
 * inferior direito da moldura, fora da barrinha de ações — em tela
 * estreita o contador na barrinha quebrava o layout junto dos
 * outros ícones.
 */
export const Badge = styled.span`
  position: absolute;
  right: 1.2rem;
  bottom: 1.2rem;
  z-index: 4;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
  border-radius: 999px;
  background: ${({ theme }) => theme.colors.onMediaBadge};
  color: ${({ theme }) => theme.colors.onMedia};
  cursor: default;
  user-select: none;
  -webkit-touch-callout: none;
`;

export const BadgeCount = styled.span`
  font-size: 1.3rem;
  font-weight: 700;
  color: ${({ theme }) => theme.colors.onMedia};
`;

/**
 * Linha própria do contador em post sem foto (#737): acima das
 * ações desde a #745, alinhada à direita — nunca dentro da barrinha.
 */
export const Footer = styled.div`
  display: flex;
  justify-content: flex-end;
  padding: 0 2rem;

  @media (max-width: 820px) {
    padding-left: 1.6rem;
    padding-right: 1.6rem;
  }
`;
