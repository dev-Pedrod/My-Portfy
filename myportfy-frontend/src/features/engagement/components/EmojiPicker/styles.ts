import styled, { css, keyframes } from 'styled-components';

const sheetIn = keyframes`
  from { transform: translateY(3rem); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
`;

const popIn = keyframes`
  from { opacity: 0; transform: translateY(0.6rem) scale(0.97); }
  to { opacity: 1; transform: translateY(0) scale(1); }
`;

export const Backdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: 120;
  background: transparent;

  @media ${({ theme }) => theme.media.lteMedium} {
    background: ${({ theme }) => theme.colors.overlaySoft};
  }
`;

/**
 * Desktop: popover de ~340px ancorado à bandeja (posição calculada
 * pelo chamador a partir do retângulo do botão). Celular: folha de
 * baixo na linguagem do produto (alça, raio só no topo, safe-area),
 * como o painel de notificações. No celular, $vvBottom/$vvHeight
 * são a base e a altura da viewport visual: com o teclado aberto,
 * a folha sobe e encolhe junto da área visível, em vez de ficar
 * atrás dele (#889); sem viewport visual, valem o rodapé e os
 * 72vh de sempre.
 */
export const Panel = styled.div<{
  $left: number;
  $bottom: number | null;
  $top: number | null;
  $vvBottom: number | null;
  $vvHeight: number | null;
}>`
  ${({ theme, $left, $bottom, $top, $vvBottom, $vvHeight }) => css`
    position: fixed;
    left: ${$left}px;
    ${$top !== null ? `top: ${$top}px;` : `bottom: ${$bottom ?? 8}px;`}
    z-index: 121;
    display: flex;
    flex-direction: column;
    width: 34rem;
    max-width: calc(100vw - 2.4rem);
    max-height: 40rem;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: ${theme.radii.medium};
    background: ${theme.colors.surface};
    box-shadow: ${theme.shadows.cardHover};
    animation: ${popIn} 140ms ease-out;
    overflow: hidden;

    @media ${theme.media.lteMedium} {
      left: 0;
      right: 0;
      top: auto;
      bottom: ${$vvBottom ?? 0}px;
      width: auto;
      max-width: none;
      max-height: ${$vvHeight === null ? '72vh' : `min(72vh, ${$vvHeight}px)`};
      border: none;
      border-radius: ${theme.radii.medium} ${theme.radii.medium} 0 0;
      padding-bottom: env(safe-area-inset-bottom);
      animation: ${sheetIn} 180ms ease-out;
    }
  `}
`;

export const Handle = styled.span`
  ${({ theme }) => css`
    display: none;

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

export const SearchBar = styled.div`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    gap: 0.8rem;
    margin: 1.2rem 1.2rem 0.4rem;
    padding: 0 1.2rem;
    height: ${theme.controls.medium};
    border-radius: ${theme.radii.pill};
    background: ${theme.colors.surfaceMuted};
    color: ${theme.colors.textMuted};

    input {
      flex: 1;
      min-width: 0;
      border: none;
      background: transparent;
      font-family: ${theme.font.family.body};
      font-size: 1.5rem;
      color: ${theme.colors.text};
      outline: none;

      &::placeholder {
        color: ${theme.colors.textMuted};
      }
    }

    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border: none;
      background: transparent;
      color: ${theme.colors.textMuted};
      cursor: pointer;
      padding: 0.4rem;
    }
  `}
`;

export const ScrollArea = styled.div`
  overflow-y: auto;
  padding: 0.4rem 1.2rem 1.2rem;
  overscroll-behavior: contain;
`;

export const SectionTitle = styled.h3`
  ${({ theme }) => css`
    margin: 1rem 0 0.4rem;
    font-family: ${theme.font.family.body};
    font-size: 1.25rem;
    font-weight: ${theme.font.weight.bold};
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: ${theme.colors.textMuted};
  `}
`;

export const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(4.4rem, 1fr));
`;

export const Cell = styled.button`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 4.4rem;
    border: none;
    border-radius: ${theme.radii.small};
    background: transparent;
    font-size: 2.4rem;
    line-height: 1;
    cursor: pointer;

    &:hover,
    &:focus-visible {
      background: ${theme.colors.mintSoft};
    }
    &:focus-visible {
      outline: 0.25rem solid ${theme.colors.focusRing};
      outline-offset: -0.2rem;
    }
  `}
`;

export const Empty = styled.p`
  ${({ theme }) => css`
    margin: 1.6rem 0;
    text-align: center;
    font-family: ${theme.font.family.body};
    font-size: 1.4rem;
    color: ${theme.colors.textMuted};
  `}
`;
