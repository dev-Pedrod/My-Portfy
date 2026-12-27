import styled, { css } from 'styled-components';

export const Overlay = styled.div`
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 2.4rem;
  background: ${({ theme }) => theme.colors.overlayStrong};

  @media (max-width: 820px) {
    padding: 0;
  }
`;

export const Dialog = styled.div`
  ${({ theme }) => css`
    position: relative;
    width: min(72rem, 100%);
    max-height: calc(100dvh - 4.8rem);
    overflow-y: auto;
    border-radius: 2rem;
    background: ${theme.colors.surface};
    box-shadow: ${theme.shadows.cardHover};

    @media (max-width: 820px) {
      width: 100%;
      /* 100% do overlay, que acompanha a viewport visual (teclado). */
      height: 100%;
      max-height: 100%;
      border-radius: 0;
    }
  `}
`;

export const CloseButton = styled.button`
  ${({ theme }) => css`
    position: sticky;
    top: 1.2rem;
    z-index: 2;
    float: right;
    display: inline-flex;
    width: 4.4rem;
    height: 4.4rem;
    margin: 1.2rem 1.2rem -5.6rem 0;
    align-items: center;
    justify-content: center;
    border: 0;
    border-radius: 50%;
    background: ${theme.colors.mediaCloseBackground};
    color: ${theme.colors.mediaCloseForeground};
    font-size: 2rem;
    cursor: pointer;
    box-shadow: ${theme.shadows.card};
  `}
`;

export const Message = styled.p`
  ${({ theme }) => css`
    padding: 4.8rem 2.4rem;
    color: ${theme.colors.navy};
    font-family: ${theme.font.family.body};
    font-size: ${theme.font.sizes.medium};
    text-align: center;
  `}
`;
