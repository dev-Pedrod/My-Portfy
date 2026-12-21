import styled, { css } from "styled-components";

/** Barra social flutuante do portfólio público (menta/navy). */
export const Bar = styled.div`
  ${({ theme }) => css`
    position: fixed;
    left: 2.4rem;
    bottom: 2.4rem;
    z-index: 70;
    display: inline-flex;
    align-items: center;
    gap: 1.6rem;
    padding: 1rem 1.6rem;
    border-radius: 999px;
    background: ${theme.colors.surface};
    border: 0.1rem solid ${theme.colors.border};
    box-shadow: 0 0.8rem 2.4rem rgba(16, 21, 34, 0.22);

    @media ${theme.media.lteMedium} {
      left: 1.2rem;
      right: 1.2rem;
      bottom: 1.2rem;
      justify-content: space-between;
      gap: 0.8rem;
      padding: 0.8rem 1.2rem;
    }
  `}
`;

export const Counter = styled.button`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: baseline;
    gap: 0.5rem;
    padding: 0.4rem 0.2rem;
    border: none;
    background: none;
    cursor: pointer;
    font-family: ${theme.font.family.body};
    font-size: 1.4rem;
    color: ${theme.colors.textMuted};

    strong {
      font-family: ${theme.font.family.heading};
      font-size: 1.6rem;
      color: ${theme.colors.navy};
    }

    &:hover,
    &:focus-visible {
      color: ${theme.colors.mintDark};
      text-decoration: underline;
    }
  `}
`;
