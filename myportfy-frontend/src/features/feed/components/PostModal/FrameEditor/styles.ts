import styled, { css, keyframes } from 'styled-components';

import {
  ghostButtonStyles,
  primaryButtonStyles,
} from '../../../../../shared/ui/styles/button-styles';

const fadeIn = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;

const riseIn = keyframes`
  from { opacity: 0; transform: translate(-50%, -50%) scale(0.96); }
  to { opacity: 1; transform: translate(-50%, -50%) scale(1); }
`;

const sheetIn = keyframes`
  from { transform: translateY(100%); }
  to { transform: translateY(0); }
`;

/* Casca do ConfirmAction (#701), como no painel de visibilidade:
   cartão no desktop, folha de baixo no celular, acima do composer. */
export const Overlay = styled.div`
  position: fixed;
  inset: 0;
  background: ${({ theme }) => theme.colors.overlay};
  z-index: 200;
  animation: ${fadeIn} 0.18s ease-out;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

export const ContainerModal = styled.div`
  ${({ theme }) => css`
    position: fixed;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    width: min(52rem, calc(100vw - 3.2rem));
    max-height: calc(100dvh - 3.2rem);
    overflow-y: auto;
    z-index: 201;
    padding: 2rem 2rem 1.6rem;
    background: ${theme.colors.surface};
    border-radius: 1.6rem;
    box-shadow: ${theme.shadows.cardHover};
    animation: ${riseIn} 0.18s ease-out;

    @media (prefers-reduced-motion: reduce) {
      animation: none;
    }

    @media ${theme.media.lteMedium} {
      left: 0;
      right: 0;
      top: auto;
      bottom: 0;
      transform: none;
      width: auto;
      max-height: 92dvh;
      border-radius: 1.6rem 1.6rem 0 0;
      animation: ${sheetIn} 0.22s ease-out;

      @media (prefers-reduced-motion: reduce) {
        animation: none;
      }
    }
  `}
`;

export const Handle = styled.span`
  display: none;

  @media ${({ theme }) => theme.media.lteMedium} {
    display: block;
    width: 4rem;
    height: 0.4rem;
    margin: 0 auto 1.2rem;
    border-radius: 999px;
    background: ${({ theme }) => theme.colors.border};
  }
`;

export const Header = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.2rem;
`;

export const Title = styled.h2`
  ${({ theme }) => css`
    font-family: 'Montserrat', sans-serif;
    font-size: 1.8rem;
    font-weight: 700;
    color: ${theme.colors.navy};
    margin: 0;
  `}
`;

export const CloseButton = styled.button`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 3.6rem;
    height: 3.6rem;
    border: none;
    border-radius: 50%;
    background: none;
    color: ${theme.colors.textMuted};
    cursor: pointer;

    &:hover {
      color: ${theme.colors.navy};
      background: ${theme.colors.surfaceHoverSoft};
    }
  `}
`;

export const Tabs = styled.div`
  ${({ theme }) => css`
    display: flex;
    gap: 0.4rem;
    margin-top: 1.2rem;
    border-bottom: 0.1rem solid ${theme.colors.border};
  `}
`;

export const Tab = styled.button<{ $active: boolean }>`
  ${({ theme, $active }) => css`
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.8rem 1.2rem;
    border: none;
    background: none;
    font: inherit;
    font-size: 1.45rem;
    font-weight: ${$active ? 700 : 500};
    color: ${$active ? theme.colors.navy : theme.colors.textMuted};
    cursor: pointer;
    box-shadow: ${
      $active ? `inset 0 -0.3rem 0 ${theme.colors.mintStrong}` : 'none'
    };
  `}
`;

/** Pontinho da aba que tem ajuste próprio (#1014). */
export const TabDot = styled.span`
  width: 0.7rem;
  height: 0.7rem;
  border-radius: 50%;
  background: ${({ theme }) => theme.colors.mintDark};
`;

/**
 * Palco do enquadramento do feed: o quadrado 1:1 da moldura do
 * card. No encaixe `contain` (foto inteira, #1019), o fundo do
 * palco é o da moldura da exibição (#857): a superfície do post.
 */
export const FeedStage = styled.div<{ $fit?: 'cover' | 'contain' }>`
  ${({ theme, $fit }) => css`
    position: relative;
    width: min(100%, 38rem);
    aspect-ratio: 1 / 1;
    margin: 1.6rem auto 0;
    border-radius: 1.2rem;
    overflow: hidden;
    background: ${
      $fit === 'contain' ? theme.colors.surface : theme.colors.surfaceSunken
    };
    touch-action: none;
    cursor: grab;

    /* Celular (#1020): o editor inteiro cabe na folha sem rolar —
       o quadrado encolhe pelo que sobra da viewport depois da
       casca da folha (paddings, alça, cabeçalho, abas, linha do
       Zoom e rodapé ≈ 28rem). */
    @media ${theme.media.lteMedium} {
      width: min(100%, 38rem, max(20rem, calc(92dvh - 28rem)));
    }
  `}
`;

export const FeedStageImage = styled.img`
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  user-select: none;
  -webkit-user-drag: none;
  pointer-events: none;
`;

/**
 * Palco do corte: a foto inteira, na proporção natural dela.
 * `$naturalRatio` é a proporção (largura/altura) medida da foto:
 * no celular ela limita a largura do palco pela altura que sobra
 * na folha (#1020) — dividir a altura disponível pelo inverso da
 * proporção é multiplicar por ela, sem sair do calc clássico.
 */
export const CropStage = styled.div<{ $naturalRatio?: number | null }>`
  ${({ theme, $naturalRatio }) => css`
    position: relative;
    width: min(100%, 44rem);
    margin: 1.6rem auto 0;
    border-radius: 1.2rem;
    overflow: hidden;
    background: ${theme.colors.surfaceSunken};
    touch-action: none;

    /* Celular (#1020): foto alta não pode empurrar os chips e o
       rodapé para fora da folha. A altura do palco (largura ÷
       proporção) fica limitada ao que sobra da viewport depois
       da casca (paddings, alça, cabeçalho, abas, chips em até
       duas linhas e rodapé ≈ 33rem). */
    @media ${theme.media.lteMedium} {
      ${
        $naturalRatio
          ? css`
              width: min(
                100%,
                44rem,
                calc((92dvh - 33rem) / ${(1 / $naturalRatio).toFixed(4)})
              );
            `
          : ''
      }
    }
  `}
`;

export const CropStageImage = styled.img`
  display: block;
  width: 100%;
  height: auto;
  user-select: none;
  -webkit-user-drag: none;
  pointer-events: none;
`;

/**
 * Retângulo do corte sobre a foto: a sombra gigante escurece o
 * lado de fora; a borda marca o que fica.
 */
export const CropRect = styled.div`
  position: absolute;
  border: 0.2rem solid ${({ theme }) => theme.colors.mintStrong};
  box-shadow: 0 0 0 9999px rgba(16, 21, 34, 0.55);
  cursor: move;
`;

export const CropHandle = styled.span<{ $corner: string }>`
  position: absolute;
  width: 2.4rem;
  height: 2.4rem;
  margin: -1.2rem 0 0 -1.2rem;
  border-radius: 50%;
  background: ${({ theme }) => theme.colors.surface};
  border: 0.2rem solid ${({ theme }) => theme.colors.mintDark};
  ${({ $corner }) =>
    $corner === 'nw' &&
    css`
      left: 0;
      top: 0;
      cursor: nwse-resize;
    `}
  ${({ $corner }) =>
    $corner === 'ne' &&
    css`
      left: 100%;
      top: 0;
      cursor: nesw-resize;
    `}
  ${({ $corner }) =>
    $corner === 'sw' &&
    css`
      left: 0;
      top: 100%;
      cursor: nesw-resize;
    `}
  ${({ $corner }) =>
    $corner === 'se' &&
    css`
      left: 100%;
      top: 100%;
      cursor: nwse-resize;
    `}
`;

export const ZoomRow = styled.div`
  display: flex;
  align-items: center;
  gap: 1.2rem;
  width: min(100%, 38rem);
  margin: 1.2rem auto 0;
`;

export const ZoomLabel = styled.label`
  font-size: 1.35rem;
  font-weight: 600;
  color: ${({ theme }) => theme.colors.textMuted};
`;

export const ZoomInput = styled.input`
  flex: 1;
  accent-color: ${({ theme }) => theme.colors.mintDark};
`;

export const ZoomValue = styled.span`
  min-width: 3.6rem;
  text-align: right;
  font-size: 1.35rem;
  color: ${({ theme }) => theme.colors.textMuted};
`;

export const Chips = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.8rem;
  justify-content: center;
  margin-top: 1.2rem;
`;

export const Chip = styled.button<{ $active: boolean }>`
  ${({ theme, $active }) => css`
    padding: 0.6rem 1.2rem;
    border-radius: 999px;
    border: 0.1rem solid
      ${$active ? theme.colors.mintDark : theme.colors.border};
    background: ${$active ? theme.colors.mintSoft : theme.colors.surface};
    color: ${$active ? theme.colors.mintDark : theme.colors.textMuted};
    font: inherit;
    font-size: 1.35rem;
    font-weight: 600;
    cursor: pointer;

    &:disabled {
      opacity: 0.45;
      cursor: default;
    }
  `}
`;

export const Footer = styled.div`
  display: flex;
  justify-content: space-between;
  gap: 1.2rem;
  margin-top: 1.6rem;
`;

export const RestoreButton = styled.button`
  ${ghostButtonStyles('medium')}
`;

export const DoneButton = styled.button`
  ${primaryButtonStyles('medium')}
`;
