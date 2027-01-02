import styled, { css, keyframes } from 'styled-components';

const sheetIn = keyframes`
  from { transform: translateY(3rem); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
`;

const cardIn = keyframes`
  from { opacity: 0; transform: translateY(1rem) scale(0.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
`;

export const Overlay = styled.div`
  position: fixed;
  inset: 0;
  z-index: 130;
  background: ${({ theme }) => theme.colors.overlay};
  display: flex;
  align-items: center;
  justify-content: center;

  @media ${({ theme }) => theme.media.lteMedium} {
    align-items: flex-end;
    justify-content: stretch;
  }
`;

export const Panel = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-direction: column;
    width: 42rem;
    max-width: calc(100vw - 3.2rem);
    max-height: 80vh;
    border-radius: ${theme.radii.medium};
    background: ${theme.colors.surface};
    box-shadow: ${theme.shadows.cardHover};
    animation: ${cardIn} 160ms ease-out;
    overflow: hidden;

    @media ${theme.media.lteMedium} {
      width: 100%;
      max-width: none;
      max-height: 78vh;
      border-radius: ${theme.radii.medium} ${theme.radii.medium} 0 0;
      padding-bottom: env(safe-area-inset-bottom);
      animation: ${sheetIn} 180ms ease-out;
    }
  `}
`;

export const Handle = styled.span`
  ${({ theme }) => css`
    display: none;
    flex-shrink: 0;

    @media ${theme.media.lteMedium} {
      display: block;
      width: 4rem;
      height: 0.4rem;
      margin: 0.8rem auto 0.4rem;
      border-radius: ${theme.radii.pill};
      background: ${theme.colors.neutral};
    }
  `}
`;

export const Header = styled.div`
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  padding: 1.2rem 1.6rem 0.4rem;

  h2 {
    ${({ theme }) => css`
      margin: 0;
      font-family: ${theme.font.family.heading};
      font-size: 1.8rem;
      font-weight: ${theme.font.weight.bold};
      color: ${theme.colors.text};
    `}
  }

  button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 3.6rem;
    height: 3.6rem;
    border: none;
    border-radius: 50%;
    background: transparent;
    color: ${({ theme }) => theme.colors.textMuted};
    cursor: pointer;

    &:hover {
      background: ${({ theme }) => theme.colors.surfaceMuted};
    }
  }
`;

export const Chips = styled.div`
  display: flex;
  flex-shrink: 0;
  gap: 0.8rem;
  padding: 0.8rem 1.6rem 1.2rem;
  overflow-x: auto;
  scrollbar-width: none;
  background: ${({ theme }) => theme.colors.surface};
  border-bottom: 0.1rem solid ${({ theme }) => theme.colors.border};

  &::-webkit-scrollbar {
    display: none;
  }
`;

export const List = styled.div<{ $dimmed?: boolean }>`
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding-bottom: 0.8rem;
  overscroll-behavior: contain;
  opacity: ${({ $dimmed }) => ($dimmed ? 0.55 : 1)};
  pointer-events: ${({ $dimmed }) => ($dimmed ? 'none' : 'auto')};
  transition: opacity 150ms ease;
`;

export const Chip = styled.button<{ $selected: boolean }>`
  ${({ theme, $selected }) => css`
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    flex-shrink: 0;
    height: 3.6rem;
    padding: 0 1.2rem;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: ${theme.radii.pill};
    background: ${$selected ? theme.colors.mintSoft : theme.colors.surface};
    box-shadow: ${
      $selected ? `inset 0 0 0 0.15rem ${theme.colors.mintStrong}` : 'none'
    };
    font-family: ${theme.font.family.body};
    font-size: 1.35rem;
    font-weight: ${theme.font.weight.semibold};
    color: ${theme.colors.text};
    cursor: pointer;
    white-space: nowrap;
  `}
`;

export const Row = styled.div`
  display: flex;
  align-items: center;
  gap: 1.2rem;
  padding: 0.8rem 1.6rem;

  img {
    width: 4rem;
    height: 4rem;
    border-radius: 50%;
    object-fit: cover;
    flex-shrink: 0;
  }
`;

export const Who = styled.span`
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;

  strong {
    ${({ theme }) => css`
      font-family: ${theme.font.family.body};
      font-size: 1.45rem;
      font-weight: ${theme.font.weight.semibold};
      color: ${theme.colors.text};
    `}
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  span {
    font-size: 1.3rem;
    color: ${({ theme }) => theme.colors.textMuted};
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
`;

export const Empty = styled.p`
  ${({ theme }) => css`
    margin: 1.6rem;
    text-align: center;
    font-family: ${theme.font.family.body};
    font-size: 1.4rem;
    color: ${theme.colors.textMuted};
  `}
`;

export const LoadingMore = styled.p`
  ${({ theme }) => css`
    margin: 0;
    padding: 1.2rem 1.6rem 1.6rem;
    text-align: center;
    font-family: ${theme.font.family.body};
    font-size: 1.3rem;
    color: ${theme.colors.textMuted};
  `}
`;
