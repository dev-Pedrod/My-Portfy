import styled, { css } from 'styled-components';

export const Overlay = styled.div`
  position: fixed;
  inset: 0;
  z-index: 90;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.6rem;
  background: ${({ theme }) => theme.colors.overlay};
`;

export const Dialog = styled.div`
  ${({ theme }) => css`
    width: min(44rem, 100%);
    max-height: min(72svh, 64rem);
    display: flex;
    flex-direction: column;
    border-radius: 2rem;
    background: ${theme.colors.surface};
    color: ${theme.colors.text};
    box-shadow: ${theme.shadows.dialogStrong};
    overflow: hidden;
  `}
`;

export const Header = styled.div`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 1.8rem 2.2rem;
    border-bottom: 0.1rem solid ${theme.colors.border};

    h2 {
      margin: 0;
      font-family: ${theme.font.family.heading};
      font-size: 1.9rem;
      color: ${theme.colors.navy};
    }
  `}
`;

export const CloseButton = styled.button`
  ${({ theme }) => css`
    display: inline-flex;
    padding: 0.8rem;
    border: none;
    border-radius: 999px;
    background: ${theme.colors.mintSoft};
    color: ${theme.colors.navy};
    cursor: pointer;

    &:hover,
    &:focus-visible {
      background: ${theme.colors.mint};
    }
  `}
`;

export const List = styled.ul`
  margin: 0;
  padding: 0.8rem 1.2rem;
  list-style: none;
  overflow-y: auto;
`;

export const Item = styled.li`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    gap: 1.2rem;
    padding: 1rem;

    img {
      width: 4.4rem;
      height: 4.4rem;
      border-radius: 999px;
      object-fit: cover;
      background: ${theme.colors.mintSoft};
    }

    .who {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
    }

    .name {
      font-family: ${theme.font.family.heading};
      font-weight: ${theme.font.weight.semibold};
      font-size: 1.5rem;
      color: ${theme.colors.navy};
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .username {
      font-size: 1.35rem;
      color: ${theme.colors.textMuted};
    }
  `}
`;

export const Message = styled.p`
  ${({ theme }) => css`
    margin: 0;
    padding: 2.4rem;
    text-align: center;
    color: ${theme.colors.textMuted};
    font-size: 1.5rem;
  `}
`;

export const MoreButton = styled.button`
  ${({ theme }) => css`
    margin: 0.8rem auto 1.6rem;
    padding: 0.8rem 1.8rem;
    border-radius: 999px;
    border: 0.15rem solid ${theme.colors.navy};
    background: ${theme.colors.surface};
    color: ${theme.colors.navy};
    font-family: ${theme.font.family.heading};
    font-weight: ${theme.font.weight.semibold};
    cursor: pointer;

    &:hover:not(:disabled),
    &:focus-visible:not(:disabled) {
      background: ${theme.colors.mint};
    }
  `}
`;
