import styled, { css } from 'styled-components';

export const Thumb = styled.div`
  ${({ theme }) => css`
    flex: none;
    width: 8.4rem;
    min-height: 6.4rem;
    max-height: 9rem;
    overflow: hidden;
    padding: 0.7rem;
    border-radius: 1rem;
    background: ${theme.colors.mintSoft};
    display: grid;
    gap: 0.35rem;
    align-content: start;
    font-size: 0.85rem;
    line-height: 1.25;
    color: ${theme.colors.navy};

    strong {
      font-family: ${theme.font.family.heading};
      font-size: 1rem;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    p {
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
      overflow: hidden;
      color: ${theme.colors.textMuted};
    }
    span {
      background: ${theme.colors.surface};
      border: 0.1rem solid ${theme.colors.mint};
      border-radius: 0.5rem;
      padding: 0.2rem 0.4rem;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    &[data-block='DIVIDER'] p {
      border-top: 0.2rem solid ${theme.colors.mintStrong};
      padding-top: 0.4rem;
    }
    &[data-block='CTA'] p {
      background: ${theme.colors.mint};
      border-radius: 999px;
      text-align: center;
      padding: 0.3rem;
      color: ${theme.colors.navy};
      font-weight: 700;
    }
  `}
`;
