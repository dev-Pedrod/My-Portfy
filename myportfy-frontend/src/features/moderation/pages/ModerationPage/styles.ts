import styled, { css } from 'styled-components';

export const Page = styled.main`
  ${({ theme }) => css`
    max-width: 88rem;
    margin: 0 auto;
    padding: 2.4rem 1.6rem 6.4rem;
    color: ${theme.colors.text};
    font-family: ${theme.font.family.body};

    h1 {
      font-family: ${theme.font.family.heading};
      font-size: 2.8rem;
      color: ${theme.colors.navy};
      margin: 0 0 0.8rem;
    }
  `}
`;

export const Subtitle = styled.p`
  ${({ theme }) => css`
    color: ${theme.colors.textMuted};
    font-size: 1.5rem;
    margin: 0 0 2.4rem;
  `}
`;

export const SectionTitle = styled.h2`
  ${({ theme }) => css`
    font-family: ${theme.font.family.heading};
    font-size: 2rem;
    color: ${theme.colors.navy};
    margin: 3.2rem 0 0.8rem;
  `}
`;

export const List = styled.div`
  display: flex;
  flex-direction: column;
  gap: 1.6rem;
`;

export const CaseCard = styled.article`
  ${({ theme }) => css`
    padding: 2rem;
    background: ${theme.colors.surface};
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 1.6rem;
  `}
`;

export const CaseHeader = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 1rem;
  margin-bottom: 1rem;
`;

export const Risk = styled.strong`
  ${({ theme }) => css`
    font-family: ${theme.font.family.heading};
    font-size: 2rem;
    color: ${theme.colors.crimsonDark};
  `}
`;

export const Meta = styled.span`
  ${({ theme }) => css`
    color: ${theme.colors.textMuted};
    font-size: 1.35rem;
  `}
`;

export const Badge = styled.span`
  ${({ theme }) => css`
    padding: 0.3rem 0.9rem;
    border-radius: 999px;
    background: ${theme.colors.mintSoft};
    color: ${theme.colors.mintDark};
    font-size: 1.25rem;
    font-weight: 700;
  `}
`;

export const Snapshot = styled.blockquote`
  ${({ theme }) => css`
    margin: 0 0 1.2rem;
    padding: 1.2rem 1.6rem;
    border-left: 0.4rem solid ${theme.colors.mintStrong};
    background: ${theme.colors.background};
    border-radius: 0 1.2rem 1.2rem 0;
    font-size: 1.45rem;
    line-height: 1.55;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  `}
`;

export const Components = styled.p`
  ${({ theme }) => css`
    color: ${theme.colors.textMuted};
    font-size: 1.3rem;
    margin: 0 0 1.6rem;
    overflow-wrap: anywhere;
  `}
`;

export const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.8rem;
`;

export const ActionButton = styled.button<{ $danger?: boolean }>`
  ${({ theme, $danger }) => css`
    min-height: 4rem;
    padding: 0.8rem 1.6rem;
    border-radius: 999px;
    border: 0.15rem solid
      ${$danger ? theme.colors.crimson : theme.colors.border};
    background: ${theme.colors.surface};
    color: ${$danger ? theme.colors.crimsonDark : theme.colors.navy};
    font-family: ${theme.font.family.heading};
    font-size: 1.35rem;
    font-weight: 700;
    cursor: pointer;

    &:hover:not(:disabled),
    &:focus-visible:not(:disabled) {
      background: ${$danger ? theme.colors.dangerSurface : theme.colors.mintSoft};
    }

    &:disabled {
      opacity: 0.65;
      cursor: wait;
    }
  `}
`;

export const Message = styled.p`
  ${({ theme }) => css`
    color: ${theme.colors.textMuted};
    font-size: 1.5rem;
    text-align: center;
    padding: 3.2rem 1.6rem;
  `}
`;

export const LogList = styled.ul`
  ${({ theme }) => css`
    margin: 1.2rem 0 0;
    padding: 1.2rem 1.6rem;
    background: ${theme.colors.background};
    border-radius: 1.2rem;
    font-size: 1.35rem;
    color: ${theme.colors.textMuted};
  `}
`;
