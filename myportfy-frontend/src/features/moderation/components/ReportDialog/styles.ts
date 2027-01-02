import styled, { css } from 'styled-components';

export const Overlay = styled.div`
  position: fixed;
  inset: 0;
  /* Acima do detalhe da publicação (100) e abaixo da confirmação (200). */
  z-index: 110;
  background: ${({ theme }) => theme.colors.overlayLight};
`;

export const Dialog = styled.div`
  ${({ theme }) => css`
    position: fixed;
    z-index: 111;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    width: min(46rem, calc(100vw - 3.2rem));
    max-height: calc(100dvh - 3.2rem);
    overflow-y: auto;
    box-sizing: border-box;
    padding: 2.4rem;
    border-radius: 1.8rem;
    background: ${theme.colors.surface};
    color: ${theme.colors.navy};
    font-family: ${theme.font.family.body};
    box-shadow: ${theme.shadows.dialog};
  `}
`;

export const Title = styled.h2`
  ${({ theme }) => css`
    margin: 0 0 1rem;
    font-family: ${theme.font.family.heading};
    font-size: 2rem;
    color: ${theme.colors.navy};
  `}
`;

export const Text = styled.p`
  ${({ theme }) => css`
    margin: 0 0 1.6rem;
    font-size: 1.45rem;
    line-height: 1.55;
    color: ${theme.colors.textMuted};
  `}
`;

export const ReasonList = styled.div`
  display: grid;
  gap: 0.8rem;
  margin: 0 0 1.6rem;
`;

export const ReasonOption = styled.label<{ $selected: boolean }>`
  ${({ theme, $selected }) => css`
    display: flex;
    align-items: center;
    gap: 1rem;
    min-height: 4.4rem;
    padding: 0.8rem 1.4rem;
    border-radius: 1.2rem;
    border: 0.15rem solid
      ${$selected ? theme.colors.mintStrong : theme.colors.border};
    background: ${$selected ? theme.colors.mintSoft : theme.colors.surface};
    font-size: 1.45rem;
    font-weight: 600;
    cursor: pointer;

    input {
      /* Radio desenhado pelo produto (#1036): no esquema escuro da
         página, o radio nativo sai quase preto, fora da paleta. */
      appearance: none;
      flex: none;
      display: grid;
      place-content: center;
      width: 1.8rem;
      height: 1.8rem;
      margin: 0;
      border-radius: 50%;
      border: 0.2rem solid ${theme.colors.border};
      background: ${theme.colors.surfaceSunken};
      cursor: pointer;

      &::before {
        content: '';
        width: 0.8rem;
        height: 0.8rem;
        border-radius: 50%;
        background: ${theme.colors.surface};
        transform: scale(0);
      }

      &:checked {
        border-color: ${theme.colors.mintDark};
        background: ${theme.colors.mintDark};
      }

      &:checked::before {
        transform: scale(1);
      }

      &:focus-visible {
        outline: 0.2rem solid ${theme.colors.focusRing};
        outline-offset: 0.2rem;
      }
    }
  `}
`;

export const Details = styled.textarea`
  ${({ theme }) => css`
    width: 100%;
    box-sizing: border-box;
    min-height: 8rem;
    padding: 1.2rem;
    border-radius: 1.2rem;
    border: 0.15rem solid ${theme.colors.border};
    /* Fundo de campo do produto (#1036): sem ele, no tema escuro o
       navegador pinta o textarea com a paleta dele, quase preta. */
    background: ${theme.colors.surfaceSunken};
    font-family: ${theme.font.family.body};
    font-size: 1.45rem;
    color: ${theme.colors.navy};
    resize: vertical;

    &:focus-visible {
      outline: 0.2rem solid ${theme.colors.focusRing};
      outline-offset: 0.2rem;
    }
  `}
`;

export const Actions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 1rem;
  flex-wrap: wrap;
  margin-top: 1.6rem;
`;

export const CancelButton = styled.button`
  ${({ theme }) => css`
    min-height: 4.4rem;
    padding: 0 1.8rem;
    border-radius: 999px;
    border: 0.15rem solid ${theme.colors.border};
    background: ${theme.colors.surface};
    color: ${theme.colors.navy};
    font-family: ${theme.font.family.heading};
    font-size: 1.4rem;
    font-weight: 600;
    cursor: pointer;

    &:hover:not(:disabled),
    &:focus-visible:not(:disabled) {
      background: ${theme.colors.mintSoft};
    }

    &:disabled {
      opacity: 0.65;
      cursor: wait;
    }
  `}
`;

export const ConfirmButton = styled.button`
  ${({ theme }) => css`
    min-height: 4.4rem;
    padding: 0 1.8rem;
    border-radius: 999px;
    border: 0.15rem solid ${theme.colors.mintStrong};
    background: ${theme.colors.mintStrong};
    color: ${theme.colors.navy};
    font-family: ${theme.font.family.heading};
    font-size: 1.4rem;
    font-weight: 700;
    cursor: pointer;

    &:hover:not(:disabled),
    &:focus-visible:not(:disabled) {
      background: ${theme.colors.mint};
    }

    &:disabled {
      opacity: 0.65;
      cursor: wait;
    }
  `}
`;
