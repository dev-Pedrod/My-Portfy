import styled, { css } from 'styled-components';

/**
 * Seguir é ação primária na identidade clara: fundo menta forte com
 * texto navy. Seguindo vira secundário (superfície branca, borda e
 * texto navy). Navy nunca é fundo de botão (#281).
 */
export const Button = styled.button<{
  $followed?: boolean;
  $compact?: boolean;
}>`
  ${({ theme, $followed, $compact }) => css`
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    /* Compacto (sugestões): texto verde discreto, sem pílula. */
    padding: ${$compact ? '0.6rem 0.4rem' : '0.9rem 1.8rem'};
    min-height: ${$compact ? '4.4rem' : 'auto'};
    border-radius: 999px;
    border: 0.15rem solid
      ${$compact ? 'transparent' : $followed ? theme.colors.navy : theme.colors.mintStrong};
    background: ${$compact ? 'transparent' : $followed ? theme.colors.surface : theme.colors.mintStrong};
    color: ${
      $compact
        ? theme.colors.mintDark
        : $followed
          ? theme.colors.navy
          : theme.colors.onMint
    };
    font-family: ${theme.font.family.heading};
    font-size: ${$compact ? '1.3rem' : '1.45rem'};
    font-weight: ${theme.font.weight.semibold};
    cursor: pointer;
    white-space: nowrap;
    transition:
      background 0.15s ease,
      color 0.15s ease;

    &:hover:not(:disabled),
    &:focus-visible:not(:disabled) {
      background: ${$compact ? theme.colors.mintSoft : theme.colors.mint};
      border-color: ${$compact ? 'transparent' : theme.colors.mint};
      color: ${$compact ? theme.colors.mintDark : theme.colors.onMint};
    }

    &:disabled {
      opacity: 0.65;
      cursor: wait;
    }
  `}
`;
