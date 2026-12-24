import styled, { css } from 'styled-components';

/**
 * Manchas menta orgânicas e desfocadas atrás do cartão (#586):
 * blur forte sobre formas arredondadas irregulares, sem nada
 * dentro do cartão.
 */
export const Blobs = styled.div`
  ${({ theme }) => css`
    position: fixed;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
    z-index: 0;

    span {
      position: absolute;
      border-radius: 46% 54% 52% 48% / 44% 46% 54% 56%;
      background: ${theme.colors.mint};
      filter: blur(6rem);
      opacity: 0.55;
    }

    .blob-a {
      width: 34rem;
      height: 34rem;
      top: -8rem;
      right: 6%;
    }

    .blob-b {
      width: 26rem;
      height: 26rem;
      bottom: -6rem;
      left: 4%;
      background: ${theme.colors.mintStrong};
      opacity: 0.35;
    }

    .blob-c {
      width: 18rem;
      height: 18rem;
      top: 42%;
      right: -4rem;
      opacity: 0.4;
    }
  `}
`;

export const LogoDiv = styled.div`
  ${({ theme }) => css`
    height: 3rem;
    z-index: 9;
    margin-top: -2rem;
    padding: 1rem;
    position: fixed;

    @media ${theme.media.lteMedium} {
      position: sticky;
      height: 3rem;
      margin-top: -0.5rem;
      margin-bottom: 4rem;
      margin-left: -1rem;
    }
  `}
`;
