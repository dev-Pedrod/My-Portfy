import styled, { css, keyframes } from 'styled-components';

export const Wrapper = styled.div`
  position: relative;
`;
export const BellButton = styled.button`
  ${({ theme }) => css`
    position: relative;
    display: inline-flex;
    width: 4.4rem;
    height: 4.4rem;
    align-items: center;
    justify-content: center;
    border: none;
    background: none;
    color: ${theme.colors.textMuted};
    font-size: 2rem;
    cursor: pointer;
    &:hover {
      color: ${theme.colors.navy};
    }
  `}
`;
export const Badge = styled.span`
  ${({ theme }) => css`
    position: absolute;
    top: -0.4rem;
    right: -0.4rem;
    min-width: 2rem;
    height: 2rem;
    padding: 0 0.5rem;
    border-radius: ${theme.radii.pill};
    background: ${theme.colors.crimson};
    color: #fff;
    font-size: 1.15rem;
    font-weight: ${theme.font.weight.bold};
    display: inline-flex;
    align-items: center;
    justify-content: center;
  `}
`;
export const Dropdown = styled.div`
  ${({ theme }) => css`
    position: absolute;
    top: 5.2rem;
    right: 0;
    z-index: 120;
    width: min(36rem, calc(100vw - 3.2rem));
    max-height: 48rem;
    overflow-y: auto;
    padding: 1rem;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 1.6rem;
    background: ${theme.colors.surface};
    box-shadow: ${theme.shadows.cardHover};

    /* No mobile o sino nao fica na borda direita (avatar e menu vem
       depois), entao ancorar no sino joga o painel para fora da tela.
       Fixo nas margens da viewport, abaixo da navbar. */
    @media ${theme.media.lteMedium} {
      position: fixed;
      top: 7.2rem;
      right: 1.6rem;
      left: 1.6rem;
      width: auto;
      max-height: calc(100svh - 9.6rem);
    }
  `}
`;
const sheetIn = keyframes`
  from {
    opacity: 0;
    transform: translateY(1.2rem);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
`;

/**
 * Folha do celular (#608): renderizada via portal no body (o
 * backdrop-filter da navbar prende o fixed dos filhos), ancorada
 * acima da barra inferior (5.6rem + safe-area) com respiro de 0.8rem.
 * Sem overflow próprio: quem rola é o SheetScroll, para a pontinha
 * não ser cortada.
 */
export const Sheet = styled.div`
  ${({ theme }) => css`
    position: fixed;
    right: 1.2rem;
    bottom: calc(5.6rem + 0.8rem + env(safe-area-inset-bottom));
    left: 1.2rem;
    z-index: 120;
    max-height: min(54rem, calc(100svh - 18rem));
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 1.6rem;
    background: ${theme.colors.surface};
    box-shadow: ${theme.shadows.cardHover};
    animation: ${sheetIn} 0.22s ease-out;

    @media (prefers-reduced-motion: reduce) {
      animation: none;
    }
  `}
`;
export const SheetScroll = styled.div`
  max-height: inherit;
  overflow-y: auto;
  padding: 1rem;
  border-radius: inherit;
`;
/**
 * Pontinha da folha: quadradinho rotacionado com o centro sobre a
 * borda inferior do painel; a posição horizontal (left, em px) é
 * medida no clique a partir do centro real do item Notificações.
 */
export const Tip = styled.span`
  ${({ theme }) => css`
    position: absolute;
    bottom: -0.8rem;
    width: 1.6rem;
    height: 1.6rem;
    transform: translateX(-50%) rotate(45deg);
    border-right: 0.1rem solid ${theme.colors.border};
    border-bottom: 0.1rem solid ${theme.colors.border};
    border-bottom-right-radius: 0.4rem;
    background: ${theme.colors.surface};
    box-shadow: 0.3rem 0.3rem 0.5rem rgba(16, 21, 34, 0.08);
    pointer-events: none;
  `}
`;
export const Header = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.4rem 0.6rem 1rem;
`;
export const Title = styled.p`
  ${({ theme }) => css`
    font-family: ${theme.font.family.heading};
    font-size: 1.6rem;
    font-weight: ${theme.font.weight.bold};
    color: ${theme.colors.navy};
  `}
`;
export const Ghost = styled.button`
  ${({ theme }) => css`
    min-height: 3.6rem;
    padding: 0 1rem;
    border: none;
    border-radius: ${theme.radii.pill};
    background: transparent;
    color: ${theme.colors.mintDark};
    font-size: 1.3rem;
    font-weight: ${theme.font.weight.bold};
    cursor: pointer;
    &:hover {
      color: ${theme.colors.navy};
    }
  `}
`;
export const Item = styled.div<{ $read: boolean }>`
  ${({ theme, $read }) => css`
    display: flex;
    gap: 1rem;
    width: 100%;
    padding: 1rem;
    border: none;
    border-radius: 1.2rem;
    background: ${$read ? 'transparent' : theme.colors.mintSoft};
    text-align: left;
    cursor: pointer;
    &:hover {
      color: ${theme.colors.navy};
    }
    img {
      width: 4rem;
      height: 4rem;
      border-radius: 50%;
      object-fit: cover;
      flex-shrink: 0;
    }
  `}
`;
export const ItemText = styled.span`
  ${({ theme }) => css`
    font-size: 1.4rem;
    line-height: 1.45;
    color: ${theme.colors.navy};
    small {
      display: block;
      color: ${theme.colors.textMuted};
      margin-top: 0.2rem;
    }
  `}
`;
export const Message = styled.p`
  ${({ theme }) => css`
    padding: 1rem;
    font-size: 1.4rem;
    color: ${theme.colors.textMuted};
  `}
`;

export const ItemAction = styled.button`
  ${({ theme }) => css`
    display: inline;
    padding: 0;
    border: none;
    background: transparent;
    font: inherit;
    color: inherit;
    text-align: left;
    cursor: pointer;
    border-radius: 0.4rem;
    &:focus-visible {
      outline: 0.2rem solid ${theme.colors.mintDark};
      outline-offset: 0.2rem;
    }
  `}
`;
