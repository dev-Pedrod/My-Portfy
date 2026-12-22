import styled, { css } from 'styled-components';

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
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 50%;
    background: ${theme.colors.surface};
    color: ${theme.colors.navy};
    font-size: 2rem;
    cursor: pointer;
    &:hover {
      background: ${theme.colors.mintSoft};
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
      background: ${theme.colors.mintSoft};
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
      background: ${theme.colors.mintSoft};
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
