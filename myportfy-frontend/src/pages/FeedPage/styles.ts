import styled, { css } from "styled-components";

export const Main = styled.main`
  ${({ theme }) => css`
    max-width: 124rem;
    margin: 0 auto;
    padding: 4rem 2.4rem 6.4rem;

    @media ${theme.media.lteMedium} {
      padding: 2.8rem 1.6rem 4.8rem;
    }
  `}
`;

export const Header = styled.div`
  ${({ theme }) => css`
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 2.4rem;

    @media ${theme.media.lteMedium} {
      flex-direction: column;
      align-items: flex-start;
    }
  `}
`;

export const Title = styled.h1`
  ${({ theme }) => css`
    font-size: clamp(3.2rem, 4vw, 4.4rem);
    font-weight: 800;
    color: ${theme.colors.navy};
  `}
`;

export const Subtitle = styled.p`
  ${({ theme }) => css`
    margin-top: 0.8rem;
    font-size: 1.6rem;
    color: ${theme.colors.textMuted};
  `}
`;

export const CreateButton = styled.button`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    gap: 0.8rem;
    padding: 1.3rem 2.4rem;
    border: 0.2rem solid ${theme.colors.border};
    border-radius: ${theme.radii.pill};
    background: ${theme.colors.surface};
    color: ${theme.colors.navy};
    font-family: ${theme.font.family.heading};
    font-size: 1.5rem;
    font-weight: ${theme.font.weight.bold};
    cursor: pointer;
    transition: ${theme.transitions.fast};
    white-space: nowrap;

    &:hover {
      border-color: ${theme.colors.mintStrong};
      background: ${theme.colors.mintSoft};
    }
  `}
`;

export const Chips = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  margin: 3.2rem 0 2.4rem;
`;

export const Chip = styled.button<{ $active?: boolean }>`
  ${({ theme, $active }) => css`
    padding: 0.9rem 1.8rem;
    border: 0.2rem solid ${$active ? theme.colors.mintStrong : theme.colors.border};
    border-radius: ${theme.radii.pill};
    background: ${$active ? theme.colors.mint : theme.colors.surface};
    color: ${theme.colors.navy};
    font-family: ${theme.font.family.heading};
    font-size: 1.4rem;
    font-weight: ${theme.font.weight.semibold};
    cursor: pointer;
    transition: ${theme.transitions.fast};

    &:hover {
      border-color: ${theme.colors.mintStrong};
      background: ${theme.colors.mintSoft};
    }
  `}
`;

export const Grid = styled.div`
  ${({ theme }) => css`
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 2.4rem;
    margin-top: 2.4rem;
    align-items: stretch;

    @media (max-width: 1024px) {
      grid-template-columns: repeat(2, 1fr);
    }

    @media ${theme.media.lteMedium} {
      grid-template-columns: 1fr;
    }
  `}
`;

export const FeedMessage = styled.p`
  ${({ theme }) => css`
    margin-top: 2.4rem;
    padding: 2.4rem;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 2rem;
    background: ${theme.colors.surface};
    color: ${theme.colors.textMuted};
    font-size: 1.55rem;
    text-align: center;
  `}
`;
