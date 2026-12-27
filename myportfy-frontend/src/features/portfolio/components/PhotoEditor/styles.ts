import styled, { css } from 'styled-components';

export const Backdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: 60;
  display: grid;
  place-items: center;
  padding: 1.6rem;
  background: ${({ theme }) => theme.colors.overlay};
  overflow-y: auto;
`;

export const Panel = styled.div`
  ${({ theme }) => css`
    width: min(64rem, 100%);
    max-height: calc(100dvh - 3.2rem);
    overflow-y: auto;
    padding: 2rem;
    border-radius: 2rem;
    background: ${theme.colors.surface};
    color: ${theme.colors.navy};
    font-family: 'Open Sans', sans-serif;

    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 1.6rem;
    }
    h2 {
      font-family: 'Montserrat', sans-serif;
      font-size: 2rem;
    }
    button {
      min-height: 4rem;
      padding: 0 1.4rem;
      border: 0.1rem solid ${theme.colors.border};
      border-radius: ${theme.radii.pill};
      background: ${theme.colors.surface};
      color: inherit;
      font: inherit;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 0.6rem;
    }
    button:focus-visible,
    input:focus-visible {
      outline: 0.25rem solid ${theme.colors.mintDark};
      outline-offset: 0.2rem;
    }
    button:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }
  `}
`;

export const Stage = styled.div`
  ${({ theme }) => css`
    position: relative;
    aspect-ratio: 4 / 3;
    overflow: hidden;
    border-radius: 46% 54% 52% 48% / 44% 46% 54% 56%;
    background:
      linear-gradient(45deg, ${theme.colors.mintSoft} 25%, transparent 25%),
      linear-gradient(-45deg, ${theme.colors.mintSoft} 25%, transparent 25%),
      ${theme.colors.surface};
    background-size: 2rem 2rem;
    cursor: grab;
    touch-action: none;
    user-select: none;

    &[data-shape='circle'] {
      aspect-ratio: 1;
      border-radius: 50%;
    }
    &[data-shape='rounded'] {
      border-radius: 2.4rem;
    }
    &[data-shape='arch'] {
      border-radius: 999px 999px 2.4rem 2.4rem;
    }
    &[data-shape='rectangle'] {
      border-radius: 0.8rem;
    }
    &[data-shape='none'] {
      border-radius: 0;
    }
    img {
      position: absolute;
      left: 50%;
      top: 50%;
      width: 100%;
      height: 100%;
      object-fit: cover;
      max-width: none;
      pointer-events: none;
    }
    p {
      padding: 2rem;
      font-size: 1.5rem;
    }
  `}
`;

export const Hint = styled.p`
  ${({ theme }) => css`
    margin-top: 0.8rem;
    font-size: 1.35rem;
    color: ${theme.colors.textMuted};
  `}
`;

export const Shapes = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.8rem;
  margin-top: 1.4rem;

  button[aria-pressed='true'] {
    background: ${({ theme }) => theme.colors.mint};
    border-color: ${({ theme }) => theme.colors.mintDark};
  }
`;

export const Slider = styled.label`
  display: grid;
  gap: 0.4rem;
  margin-top: 1.2rem;
  font-size: 1.4rem;
  font-weight: 700;

  input {
    width: 100%;
    min-height: 3.2rem;
    accent-color: ${({ theme }) => theme.colors.mintDark};
  }
`;

export const RotateRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.8rem;
  margin-top: 0.8rem;
`;

export const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.8rem;
  margin-top: 1.8rem;
`;

export const Primary = styled.button`
  background: ${({ theme }) => theme.colors.mintStrong} !important;
  color: ${({ theme }) => theme.colors.onMint} !important;
  border-color: ${({ theme }) => theme.colors.mintStrong} !important;
`;

export const ErrorText = styled.p`
  margin-top: 1.2rem;
  font-size: 1.4rem;
  color: ${({ theme }) => theme.colors.errorText};
`;
