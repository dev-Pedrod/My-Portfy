import styled, { css, keyframes } from 'styled-components';

/* Palco do editor de anexos (fluxo do LinkedIn): segue o tema
   do app — claro no modo claro, escuro só no modo escuro
   (decisão de João, 2026-12-28: o fundo escuro fixo parecia
   "modo dark" forçado). As cores vivem em variáveis CSS que o
   Container define a partir dos tokens do tema; os acentos
   seguem no verde-menta da marca (token mintStrong). */

const STAGE_BG = 'var(--ae-bg)';
const INK = 'var(--ae-ink)';
const INK_MUTED = 'var(--ae-ink-muted)';
const LINE = 'var(--ae-line)';
const GHOST_BG = 'var(--ae-ghost)';

const fadeIn = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;

const riseIn = keyframes`
  from { opacity: 0; transform: translate(-50%, -50%) scale(0.98); }
  to { opacity: 1; transform: translate(-50%, -50%) scale(1); }
`;

const sheetIn = keyframes`
  from { transform: translateY(100%); }
  to { transform: translateY(0); }
`;

export const Overlay = styled.div`
  position: fixed;
  inset: 0;
  background: ${({ theme }) => theme.colors.overlay};
  z-index: 220;
  animation: ${fadeIn} 0.18s ease-out;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

export const Container = styled.div`
  ${({ theme }) => css`
    position: fixed;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    width: min(104rem, calc(100vw - 4.8rem));
    height: min(92dvh, 84rem);
    z-index: 221;
    display: flex;
    flex-direction: column;
    --ae-bg: ${theme.colors.surface};
    --ae-ink: ${theme.colors.navy};
    --ae-ink-muted: ${theme.colors.textMuted};
    --ae-line: ${theme.colors.border};
    --ae-ghost: ${theme.colors.surfaceSunken};
    background: ${STAGE_BG};
    color: ${INK};
    border-radius: 1.6rem;
    box-shadow: ${theme.shadows.cardHover};
    overflow: hidden;
    animation: ${riseIn} 0.18s ease-out;

    @media (prefers-reduced-motion: reduce) {
      animation: none;
    }

    @media ${theme.media.lteMedium} {
      left: 0;
      right: 0;
      top: 0;
      bottom: 0;
      transform: none;
      width: auto;
      height: 100dvh;
      border-radius: 0;
      animation: ${sheetIn} 0.22s ease-out;

      @media (prefers-reduced-motion: reduce) {
        animation: none;
      }
    }
  `}
`;

export const TopBar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.2rem;
  padding: 1.2rem 1.6rem;
  flex: none;
`;

export const TextButton = styled.button`
  border: none;
  background: none;
  color: ${INK_MUTED};
  font: inherit;
  font-size: 1.5rem;
  font-weight: 600;
  padding: 0.8rem 0.4rem;
  cursor: pointer;

  &:hover {
    color: ${INK};
  }

  &:focus-visible {
    outline: 0.2rem solid ${({ theme }) => theme.colors.mintStrong};
    outline-offset: 0.2rem;
  }
`;

export const NextButton = styled.button`
  /* Só o texto sublinhado, sem pílula (decisão de João,
     2026-12-28, sobre a proposta do fluxo do LinkedIn). */
  border: none;
  background: transparent;
  color: ${INK};
  font: inherit;
  font-size: 1.5rem;
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 0.35rem;
  padding: 0.9rem 0.6rem;
  cursor: pointer;

  &:disabled {
    opacity: 0.55;
    cursor: default;
  }

  &:focus-visible {
    outline: 0.2rem solid ${({ theme }) => theme.colors.mintStrong};
    outline-offset: 0.2rem;
  }
`;

export const ToolTitle = styled.h2`
  font-family: 'Montserrat', sans-serif;
  font-size: 1.7rem;
  font-weight: 700;
  color: ${INK};
  margin: 0;
`;

export const IconButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 4rem;
  height: 4rem;
  border: none;
  border-radius: 50%;
  background: none;
  color: ${INK};
  cursor: pointer;

  &:hover {
    background: ${GHOST_BG};
  }

  &:focus-visible {
    outline: 0.2rem solid ${({ theme }) => theme.colors.mintStrong};
    outline-offset: 0.2rem;
  }
`;

/* Área do palco: na tela principal mostra a prévia do que vai
   anexado; nas ferramentas, a foto inteira com a janela. */
export const StageArea = styled.div`
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  touch-action: none;
`;

export const StageImg = styled.img`
  position: absolute;
  display: block;
  user-select: none;
  -webkit-user-drag: none;
  pointer-events: none;
  max-width: none;
`;

export const Window = styled.div`
  position: absolute;
  overflow: hidden;
  box-shadow: 0 0 0 0.2rem ${({ theme }) => theme.colors.mintStrong};
`;

export const PreviewBox = styled.div`
  position: absolute;
  overflow: hidden;
  border-radius: 0.4rem;
  box-shadow: 0 0 0 0.1rem ${LINE};
`;

export const GifNote = styled.p`
  position: absolute;
  left: 50%;
  bottom: 1.6rem;
  transform: translateX(-50%);
  margin: 0;
  padding: 0.7rem 1.4rem;
  border-radius: 999px;
  background: rgba(16, 21, 34, 0.78);
  color: #f4f7f5;
  font-size: 1.3rem;
  font-weight: 600;
  white-space: nowrap;
`;

export const GifStageImg = styled.img`
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  max-width: calc(100% - 4.8rem);
  max-height: 100%;
  display: block;
  user-select: none;
  -webkit-user-drag: none;
  pointer-events: none;
`;

export const ThumbStrip = styled.div`
  display: flex;
  justify-content: center;
  gap: 0.8rem;
  padding: 1.2rem 1.6rem 0;
  flex: none;
  flex-wrap: wrap;
`;

export const Thumb = styled.button<{ $active: boolean }>`
  ${({ theme, $active }) => css`
    width: 5.6rem;
    height: 5.6rem;
    padding: 0;
    border-radius: 0.8rem;
    overflow: hidden;
    border: 0.2rem solid ${$active ? theme.colors.mintStrong : 'transparent'};
    opacity: ${$active ? 1 : 0.55};
    background: ${GHOST_BG};
    cursor: pointer;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    &:focus-visible {
      outline: 0.2rem solid ${theme.colors.mintStrong};
      outline-offset: 0.2rem;
    }
  `}
`;

export const MainBottom = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.2rem;
  padding: 1.2rem 1.6rem 1.6rem;
  flex: none;
`;

export const EditButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 0.8rem;
  border: none;
  border-radius: 999px;
  background: ${({ theme }) => theme.colors.navy};
  color: ${({ theme }) => theme.colors.surface};
  font: inherit;
  font-size: 1.4rem;
  font-weight: 600;
  padding: 0.9rem 1.6rem;
  cursor: pointer;

  &:hover:not(:disabled) {
    opacity: 0.88;
  }

  &:disabled {
    opacity: 0.4;
    cursor: default;
  }

  &:focus-visible {
    outline: 0.2rem solid ${({ theme }) => theme.colors.mintStrong};
    outline-offset: 0.2rem;
  }
`;

export const Counter = styled.span`
  font-size: 1.3rem;
  font-weight: 600;
  color: ${INK_MUTED};
  min-width: 4.8rem;
  text-align: right;
`;

export const TabsRow = styled.div`
  display: flex;
  justify-content: center;
  gap: 2.8rem;
  padding: 0.4rem 1.6rem 0;
  flex: none;
`;

export const TabButton = styled.button<{ $active: boolean }>`
  ${({ theme, $active }) => css`
    border: none;
    background: none;
    padding: 0.8rem 0.2rem;
    font: inherit;
    font-size: 1.45rem;
    font-weight: 600;
    color: ${$active ? INK : INK_MUTED};
    box-shadow: ${
      $active ? `inset 0 -0.2rem 0 ${theme.colors.mintStrong}` : 'none'
    };
    cursor: pointer;

    &:focus-visible {
      outline: 0.2rem solid ${theme.colors.mintStrong};
      outline-offset: 0.2rem;
    }
  `}
`;

export const ControlArea = styled.div`
  flex: none;
  padding: 1.4rem 1.6rem 0.4rem;
  min-height: 7.2rem;
  display: flex;
  flex-direction: column;
  justify-content: center;
`;

export const SliderRow = styled.div`
  display: flex;
  align-items: center;
  gap: 1.2rem;
`;

export const Slider = styled.input`
  ${({ theme }) => css`
    flex: 1;
    min-width: 0;
    appearance: none;
    -webkit-appearance: none;
    height: 0.4rem;
    border-radius: 999px;
    background: ${theme.colors.border};
    outline-offset: 0.4rem;
    cursor: pointer;

    &::-webkit-slider-thumb {
      -webkit-appearance: none;
      width: 2rem;
      height: 2rem;
      border-radius: 50%;
      background: ${theme.colors.mintStrong};
      border: none;
    }

    &::-moz-range-thumb {
      width: 2rem;
      height: 2rem;
      border-radius: 50%;
      background: ${theme.colors.mintStrong};
      border: none;
    }

    &::-moz-range-track {
      height: 0.4rem;
      border-radius: 999px;
      background: ${theme.colors.border};
    }
  `}
`;

export const StepButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 3.6rem;
  height: 3.6rem;
  flex: none;
  border-radius: 50%;
  border: 0.1rem solid var(--ae-line);
  background: none;
  color: ${INK};
  cursor: pointer;

  &:disabled {
    opacity: 0.35;
    cursor: default;
  }

  &:focus-visible {
    outline: 0.2rem solid ${({ theme }) => theme.colors.mintStrong};
    outline-offset: 0.2rem;
  }
`;

export const ZoomValue = styled.span`
  min-width: 4.6rem;
  text-align: center;
  font-size: 1.4rem;
  font-weight: 600;
  color: ${INK};
  font-variant-numeric: tabular-nums;
`;

export const PillRow = styled.div`
  display: flex;
  justify-content: center;
  gap: 1rem;
  flex-wrap: wrap;
`;

export const PillButton = styled.button<{ $active?: boolean }>`
  ${({ theme, $active }) => css`
    display: inline-flex;
    align-items: center;
    gap: 0.7rem;
    border-radius: 999px;
    padding: 0.8rem 1.6rem;
    font: inherit;
    font-size: 1.4rem;
    font-weight: 600;
    cursor: pointer;
    border: 0.1rem solid ${$active ? 'transparent' : LINE};
    background: ${$active ? theme.colors.mintStrong : 'none'};
    color: ${$active ? '#101522' : INK};

    &:focus-visible {
      outline: 0.2rem solid ${theme.colors.mintStrong};
      outline-offset: 0.2rem;
    }
  `}
`;

export const AdjustList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 1rem;
`;

export const AdjustRow = styled.label`
  display: grid;
  grid-template-columns: 9.6rem 1fr 3.6rem;
  align-items: center;
  gap: 1.2rem;
  font-size: 1.35rem;
  font-weight: 600;
  color: ${INK};
`;

export const AdjustValue = styled.span`
  text-align: right;
  font-variant-numeric: tabular-nums;
  color: ${INK_MUTED};
`;

export const FilterRow = styled.div`
  display: flex;
  gap: 1.4rem;
  overflow-x: auto;
  padding: 0.2rem 0.2rem 0.6rem;
  justify-content: center;
`;

export const FilterItem = styled.button<{ $active: boolean }>`
  ${({ theme, $active }) => css`
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.6rem;
    border: none;
    background: none;
    padding: 0;
    font: inherit;
    font-size: 1.2rem;
    font-weight: 600;
    color: ${$active ? theme.colors.mintStrong : INK_MUTED};
    cursor: pointer;

    &:focus-visible {
      outline: 0.2rem solid ${theme.colors.mintStrong};
      outline-offset: 0.2rem;
    }
  `}
`;

export const FilterThumb = styled.span<{ $active: boolean }>`
  ${({ theme, $active }) => css`
    width: 6rem;
    height: 6rem;
    border-radius: 0.8rem;
    overflow: hidden;
    box-shadow: ${
      $active
        ? `0 0 0 0.2rem ${theme.colors.mintStrong}`
        : `0 0 0 0.1rem ${LINE}`
    };

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
  `}
`;

export const ToolsBottom = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.2rem;
  padding: 1.2rem 1.6rem 1.6rem;
  border-top: 0.1rem solid ${LINE};
  flex: none;
`;

export const ToolIcons = styled.div`
  display: flex;
  gap: 0.4rem;
`;

export const ToolIconButton = styled.button<{ $active: boolean }>`
  ${({ theme, $active }) => css`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 4.4rem;
    height: 4.4rem;
    border: none;
    border-radius: 50%;
    background: ${$active ? theme.colors.mintStrong : 'none'};
    color: ${$active ? '#101522' : INK_MUTED};
    cursor: pointer;

    &:hover {
      background: ${$active ? theme.colors.mintStrong : GHOST_BG};
    }

    &:focus-visible {
      outline: 0.2rem solid ${theme.colors.mintStrong};
      outline-offset: 0.2rem;
    }
  `}
`;

export const DoneButton = styled.button`
  border: none;
  background: none;
  color: ${({ theme }) => theme.colors.mintStrong};
  font: inherit;
  font-size: 1.5rem;
  font-weight: 700;
  padding: 0.8rem 0.4rem;
  cursor: pointer;

  &:focus-visible {
    outline: 0.2rem solid ${({ theme }) => theme.colors.mintStrong};
    outline-offset: 0.2rem;
  }
`;
