import styled, { css } from 'styled-components';

export const Wrap = styled.span`
  position: relative;
  display: inline-flex;
`;

export const MenuButton = styled.button<{ $plain?: boolean }>`
  ${({ theme, $plain }) => css`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 4rem;
    height: 4rem;
    border-radius: 50%;
    border: 0.15rem solid ${theme.colors.border};
    background: ${theme.colors.surface};
    color: ${theme.colors.navy};
    font-size: 1.8rem;
    cursor: pointer;
    transition:
      background 0.15s ease,
      border-color 0.15s ease;

    &:hover,
    &:focus-visible {
      background: ${theme.colors.mintSoft};
      border-color: ${theme.colors.mintStrong};
    }

    &:focus-visible {
      outline: 0.3rem solid ${theme.colors.focusRing};
      outline-offset: 0.2rem;
    }

    /* Variante do cabeçalho do perfil (#1107): só os três pontos,
       sem círculo nem fundo ao redor do botão. */
    ${
      $plain &&
      css`
        width: 3.2rem;
        height: 3.2rem;
        border: none;
        background: transparent;

        &:hover,
        &:focus-visible {
          background: ${theme.colors.mintSoft};
          border-color: transparent;
        }
      `
    }
  `}
`;

export const Menu = styled.div<{ $plain?: boolean }>`
  ${({ theme, $plain }) => css`
    position: absolute;
    right: 0;
    /* Na variante do perfil o botão mora no topo do cartão:
       o menu abre para baixo dele (#1107). */
    ${
      $plain
        ? css`
            top: calc(100% + 0.8rem);
          `
        : css`
            bottom: calc(100% + 0.8rem);
          `
    }
    z-index: 80;
    min-width: 24rem;
    padding: 0.6rem;
    border-radius: 1.4rem;
    background: ${theme.colors.surface};
    border: 0.1rem solid ${theme.colors.border};
    box-shadow: ${theme.shadows.popover};
  `}
`;

export const MenuItem = styled.button<{ $plain?: boolean }>`
  ${({ theme, $plain }) => css`
    display: flex;
    align-items: center;
    gap: 1rem;
    width: 100%;
    min-height: 4.4rem;
    padding: 0.8rem 1.2rem;
    border: none;
    border-radius: 1rem;
    background: none;
    color: ${theme.colors.navy};
    font-family: ${theme.font.family.body};
    font-size: 1.45rem;
    /* Na variante do perfil os itens vão em peso normal (#1107). */
    font-weight: ${
      $plain ? theme.font.weight.normal : theme.font.weight.semibold
    };
    text-align: left;
    cursor: pointer;

    &:hover:not(:disabled),
    &:focus-visible:not(:disabled) {
      background: ${theme.colors.mintSoft};
    }

    &:focus-visible {
      outline: 0.3rem solid ${theme.colors.focusRing};
      outline-offset: -0.3rem;
    }

    &:disabled {
      opacity: 0.65;
      cursor: wait;
    }
  `}
`;

export const Overlay = styled.div`
  position: fixed;
  inset: 0;
  z-index: 90;
  background: ${({ theme }) => theme.colors.overlayLight};
`;

export const Dialog = styled.div`
  ${({ theme }) => css`
    position: fixed;
    z-index: 91;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    width: min(44rem, calc(100vw - 3.2rem));
    max-height: calc(100vh - 3.2rem);
    overflow-y: auto;
    box-sizing: border-box;
    padding: 2.4rem;
    border-radius: 1.8rem;
    background: ${theme.colors.surface};
    color: ${theme.colors.navy};
    box-shadow: ${theme.shadows.dialog};
  `}
`;

export const DialogTitle = styled.h2`
  ${({ theme }) => css`
    margin: 0 0 1rem;
    font-family: ${theme.font.family.heading};
    font-size: ${theme.font.sizes.small};
    color: ${theme.colors.navy};
    overflow-wrap: anywhere;
  `}
`;

export const DialogText = styled.p`
  ${({ theme }) => css`
    margin: 0 0 1.2rem;
    font-size: 1.45rem;
    line-height: 1.55;
    color: ${theme.colors.textMuted};
  `}
`;

export const DurationList = styled.div`
  display: grid;
  gap: 0.8rem;
  margin: 0 0 1.6rem;
`;

export const DurationOption = styled.label<{ $selected: boolean }>`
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
    font-weight: ${theme.font.weight.semibold};
    cursor: pointer;

    input {
      accent-color: ${theme.colors.mintDark};
      width: 1.8rem;
      height: 1.8rem;
    }
  `}
`;

export const DialogActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 1rem;
  flex-wrap: wrap;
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
    font-weight: ${theme.font.weight.semibold};
    cursor: pointer;

    &:hover:not(:disabled),
    &:focus-visible:not(:disabled) {
      border-color: ${theme.colors.mintStrong};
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
    font-weight: ${theme.font.weight.semibold};
    cursor: pointer;

    &:hover:not(:disabled),
    &:focus-visible:not(:disabled) {
      background: ${theme.colors.mint};
      border-color: ${theme.colors.mint};
      color: ${theme.colors.navy};
    }

    &:disabled {
      opacity: 0.65;
      cursor: wait;
    }
  `}
`;
