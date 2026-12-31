import styled, { css } from 'styled-components';

/**
 * Painel de troca de avatar: no celular nasce de baixo (folha),
 * no desktop é um cartão central, na mesma casca dos demais
 * diálogos do produto.
 */
export const Overlay = styled.div`
  ${({ theme }) => css`
    position: fixed;
    inset: 0;
    z-index: 200;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    background: ${theme.colors.overlayBlack};

    @media (min-width: 769px) {
      align-items: center;
      padding: 1.6rem;
    }
  `}
`;

export const Panel = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-direction: column;
    width: 100%;
    max-height: 88dvh;
    background: ${theme.colors.surface};
    border-radius: 2rem 2rem 0 0;
    box-shadow: ${theme.shadows.cardHover};
    overflow: hidden;

    @media (min-width: 769px) {
      width: min(56rem, calc(100vw - 3.2rem));
      max-height: calc(100dvh - 3.2rem);
      border-radius: 1.6rem;
    }
  `}
`;

export const Header = styled.header`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 5.6rem;
    padding: 0 0.8rem 0 2rem;
    border-bottom: 0.1rem solid ${theme.colors.neutral};

    h2 {
      font-size: 1.7rem;
      font-weight: ${theme.font.weight.bold};
      color: ${theme.colors.navy};
    }
  `}
`;

export const CloseButton = styled.button`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 4rem;
    height: 4rem;
    border: none;
    border-radius: 50%;
    background: transparent;
    color: ${theme.colors.textMuted};
    font-size: 1.8rem;
    cursor: pointer;

    &:hover {
      background: ${theme.colors.surfaceMuted};
      color: ${theme.colors.navy};
    }
  `}
`;

export const Body = styled.div`
  display: flex;
  flex-direction: column;
  padding: 1.6rem 2rem 2rem;
  overflow-y: auto;
  min-height: 0;
`;

export const UploadButton = styled.button`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.8rem;
    min-height: 4.8rem;
    padding: 0 1.6rem;
    border-radius: 1.2rem;
    border: 0.2rem solid ${theme.colors.mintStrong};
    background: ${theme.colors.surface};
    color: ${theme.colors.mintDark};
    font-family: ${theme.font.family.heading};
    font-size: 1.5rem;
    font-weight: ${theme.font.weight.bold};
    cursor: pointer;

    &:hover {
      background: ${theme.colors.mintSoft};
    }
  `}
`;

export const SectionLabel = styled.p`
  ${({ theme }) => css`
    margin: 2rem 0 0;
    font-size: 1.35rem;
    font-weight: ${theme.font.weight.semibold};
    color: ${theme.colors.textMuted};
    text-align: center;
  `}
`;
