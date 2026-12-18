import styled, { css } from "styled-components";

export const Section = styled.section`
  ${({ theme }) => css`
    border-top: 0.1rem solid ${theme.colors.border};
    padding: 1.6rem 2rem 2rem;
    display: flex;
    flex-direction: column;
    gap: 1.2rem;
  `}
`;
export const Form = styled.form`
  display: flex;
  gap: 0.8rem;
  align-items: flex-start;
`;
export const Textarea = styled.textarea`
  ${({ theme }) => css`
    flex: 1;
    min-height: 4.4rem;
    padding: 1rem 1.2rem;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 1.2rem;
    font-family: ${theme.font.family.body};
    font-size: 1.45rem;
    color: ${theme.colors.navy};
    background: ${theme.colors.surface};
    resize: vertical;
    &:focus { outline: 0.2rem solid ${theme.colors.focusRing}; outline-offset: 0.1rem; }
  `}
`;
export const Primary = styled.button`
  ${({ theme }) => css`
    min-height: 4.4rem;
    padding: 0 1.6rem;
    border: none;
    border-radius: ${theme.radii.pill};
    background: ${theme.colors.mintStrong};
    color: ${theme.colors.navy};
    font-family: ${theme.font.family.heading};
    font-weight: ${theme.font.weight.bold};
    font-size: 1.4rem;
    cursor: pointer;
    &:disabled { opacity: 0.55; cursor: default; }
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
    font-size: 1.35rem;
    font-weight: ${theme.font.weight.bold};
    cursor: pointer;
    &:hover { background: ${theme.colors.mintSoft}; }
  `}
`;
export const CommentBox = styled.div<{ $depth: number }>`
  ${({ theme, $depth }) => css`
    margin-left: ${Math.min($depth, 2) * 2.4}rem;
    padding: 1rem 1.2rem;
    border-radius: 1.2rem;
    background: ${theme.colors.background};
    border: 0.1rem solid ${theme.colors.border};
  `}
`;
export const Author = styled.p`
  ${({ theme }) => css`
    font-family: ${theme.font.family.heading};
    font-size: 1.4rem;
    font-weight: ${theme.font.weight.bold};
    color: ${theme.colors.navy};
    span { color: ${theme.colors.textMuted}; font-weight: 400; font-size: 1.25rem; }
  `}
`;
export const Body = styled.p`
  ${({ theme }) => css`
    margin-top: 0.4rem;
    font-size: 1.45rem;
    line-height: 1.5;
    color: ${theme.colors.text};
    white-space: pre-line;
    word-break: break-word;
  `}
`;
export const Actions = styled.div`
  display: flex;
  gap: 0.4rem;
  flex-wrap: wrap;
  margin-top: 0.4rem;
`;
export const Message = styled.p`
  ${({ theme }) => css`
    font-size: 1.4rem;
    color: ${theme.colors.textMuted};
  `}
`;

export const CommentImage = styled.img`
  max-width: 100%;
  max-height: 32rem;
  margin-top: 0.8rem;
  border-radius: 1.2rem;
  object-fit: contain;
  display: block;
`;

export const FileLabel = styled.label`
  ${({ theme }) => css`
    display: inline-flex;
    width: 4.4rem;
    height: 4.4rem;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    cursor: pointer;
    font-size: 1.8rem;
    &:hover { background: ${theme.colors.mintSoft}; }
    input { display: none; }
  `}
`;
