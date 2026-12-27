import { css } from 'styled-components';

/**
 * Botões padronizados do My-Portfy.
 *
 * Três alturas (tokens em theme.controls): small 3.6rem (chips e
 * ações compactas), medium 4.4rem (padrão: navbar, cards, modal,
 * editor) e large 5.2rem (CTA principal e submit de formulário).
 * Botões lado a lado usam sempre o mesmo tamanho — nada de padding
 * avulso por tela, que era a causa dos botões desalinhados.
 */

type Size = 'small' | 'medium' | 'large';

const sizeCss = (size: Size) => css`
  ${({ theme }) => css`
    min-height: ${theme.controls[size]};
    padding: 0
      ${size === 'large' ? '3rem' : size === 'medium' ? '2.2rem' : '1.6rem'};
    font-size: ${size === 'large' ? '1.6rem' : size === 'medium' ? '1.5rem' : '1.4rem'};
  `}
`;

const baseCss = css`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.8rem;
    border: 0.2rem solid transparent;
    border-radius: ${theme.radii.pill};
    font-family: ${theme.font.family.heading};
    font-weight: ${theme.font.weight.bold};
    line-height: 1.2;
    text-decoration: none;
    white-space: nowrap;
    cursor: pointer;
    transition: ${theme.transitions.fast};

    &:active:not(:disabled) {
      transform: translateY(0.1rem);
    }

    &:focus-visible {
      outline: 0.3rem solid ${theme.colors.focusRing};
      outline-offset: 0.2rem;
    }

    &:disabled {
      background: ${theme.colors.disabledBackground};
      border-color: transparent;
      color: ${theme.colors.disabledText};
      cursor: not-allowed;
      transform: none;
    }
  `}
`;

export const primaryButtonStyles = (size: Size = 'medium') => css`
  ${baseCss}
  ${sizeCss(size)}
  ${({ theme }) => css`
    background: ${theme.colors.mintStrong};
    color: ${theme.colors.onMint};

    &:hover:not(:disabled) {
      background: ${theme.colors.mint};
    }
  `}
`;

export const secondaryButtonStyles = (size: Size = 'medium') => css`
  ${baseCss}
  ${sizeCss(size)}
  ${({ theme }) => css`
    background: ${theme.colors.surface};
    border-color: ${theme.colors.border};
    color: ${theme.colors.navy};
    font-weight: ${theme.font.weight.semibold};

    &:hover:not(:disabled) {
      border-color: ${theme.colors.mintStrong};
      background: ${theme.colors.mintSoft};
    }
  `}
`;

export const ghostButtonStyles = (size: Size = 'medium') => css`
  ${baseCss}
  ${sizeCss(size)}
  ${({ theme }) => css`
    background: transparent;
    color: ${theme.colors.navy};
    font-weight: ${theme.font.weight.semibold};

    &:hover:not(:disabled) {
      background: ${theme.colors.mintSoft};
      color: ${theme.colors.mintDark};
    }
  `}
`;

/** Chip selecionável (filtros do feed, categorias do modal). */
export const chipButtonStyles = (active: boolean) => css`
  ${baseCss}
  ${sizeCss('small')}
  ${({ theme }) => css`
    background: ${active ? theme.colors.mint : theme.colors.surface};
    border-color: ${active ? theme.colors.mintStrong : theme.colors.border};
    color: ${active ? theme.colors.onMint : theme.colors.navy};
    font-weight: ${active ? theme.font.weight.bold : theme.font.weight.semibold};

    &:hover:not(:disabled) {
      border-color: ${theme.colors.mintStrong};
      background: ${active ? theme.colors.mint : theme.colors.mintSoft};
    }
  `}
`;

/** Botão só de ícone: quadrado, mesmo tamanho dos demais. */
export const iconButtonStyles = (size: Size = 'medium') => css`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: ${theme.controls[size]};
    height: ${theme.controls[size]};
    padding: 0;
    border: none;
    border-radius: 50%;
    background: transparent;
    color: ${theme.colors.navy};
    cursor: pointer;
    transition: ${theme.transitions.fast};

    &:hover:not(:disabled) {
      background: ${theme.colors.mintSoft};
      color: ${theme.colors.mintDark};
    }

    &:focus-visible {
      outline: 0.3rem solid ${theme.colors.focusRing};
      outline-offset: 0.2rem;
    }

    &:disabled {
      color: ${theme.colors.disabledText};
      cursor: not-allowed;
    }
  `}
`;
