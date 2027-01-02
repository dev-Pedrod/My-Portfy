import styled, { css, keyframes } from 'styled-components';

import { ghostButtonStyles } from '../../../../shared/ui/styles/button-styles';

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

/* Casca do ConfirmAction (#701): overlay + cartão central no
   desktop e folha de baixo no celular, acima dos demais modais. */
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
    width: min(42rem, calc(100vw - 3.2rem));
    max-height: calc(100dvh - 3.2rem);
    overflow-y: auto;
    z-index: 201;
    padding: 2.8rem 2.4rem 2.4rem;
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
      max-height: calc(100dvh - 4.8rem);
      padding: 1.2rem 2rem calc(2rem + env(safe-area-inset-bottom));
      border-radius: 1.6rem 1.6rem 0 0;
      animation: ${sheetIn} 0.22s ease-out;

      @media (prefers-reduced-motion: reduce) {
        animation: none;
      }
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
      margin: 0 auto 1.6rem;
      border-radius: ${theme.radii.pill};
      background: ${theme.colors.border};
    }
  `}
`;

export const Header = styled.div`
  display: flex;
  align-items: center;
  gap: 1.2rem;
`;

export const IconBadge = styled.span`
  ${({ theme }) => css`
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 4.8rem;
    height: 4.8rem;
    border-radius: 50%;
    background: ${theme.colors.mintSoft};
    color: ${theme.colors.mintDark};

    svg {
      width: 2.4rem;
      height: 2.4rem;
    }
  `}
`;

export const Title = styled.p`
  ${({ theme }) => css`
    font-family: ${theme.font.family.heading};
    font-size: 1.7rem;
    font-weight: ${theme.font.weight.bold};
    color: ${theme.colors.navy};
    overflow-wrap: anywhere;
  `}
`;

export const Description = styled.p`
  ${({ theme }) => css`
    margin-top: 0.4rem;
    font-size: ${theme.font.sizes.xsmall};
    color: ${theme.colors.textMuted};
    line-height: 1.5;
  `}
`;

export const Options = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
  margin-top: 2rem;
`;

export const Option = styled.button<{ $selected: boolean }>`
  ${({ theme, $selected }) => css`
    display: flex;
    align-items: center;
    gap: 1.2rem;
    width: 100%;
    min-height: 4.4rem;
    padding: 1.2rem 1.4rem;
    border: 0.1rem solid
      ${$selected ? theme.colors.mintStrong : theme.colors.border};
    border-radius: 1.2rem;
    background: ${$selected ? theme.colors.mintSoft : theme.colors.surface};
    color: ${theme.colors.navy};
    font: inherit;
    text-align: left;
    cursor: pointer;

    &:hover:not(:disabled) {
      border-color: ${theme.colors.mintStrong};
      background: ${theme.colors.mintSoft};
    }

    &:disabled {
      cursor: default;
      opacity: 0.6;
    }
  `}
`;

export const OptionTexts = styled.span`
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 0.2rem;
`;

export const OptionLabel = styled.span`
  ${({ theme }) => css`
    font-size: 1.5rem;
    font-weight: ${theme.font.weight.semibold};
  `}
`;

export const OptionHint = styled.span`
  ${({ theme }) => css`
    font-size: ${theme.font.sizes.xsmall};
    color: ${theme.colors.textMuted};
    line-height: 1.45;
  `}
`;

export const OptionCheck = styled.span<{ $selected: boolean }>`
  ${({ theme, $selected }) => css`
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 2.4rem;
    height: 2.4rem;
    border-radius: 50%;
    border: 0.1rem solid
      ${$selected ? theme.colors.mintStrong : theme.colors.border};
    background: ${$selected ? theme.colors.mintStrong : 'transparent'};
    color: ${theme.colors.navy};

    svg {
      width: 1.5rem;
      height: 1.5rem;
      opacity: ${$selected ? 1 : 0};
    }
  `}
`;

export const CloseRow = styled.div`
  display: flex;
  justify-content: center;
  margin-top: 2rem;
`;

export const CloseButton = styled.button`
  ${ghostButtonStyles('medium')}
`;

export const ErrorMessage = styled.p`
  ${({ theme }) => css`
    margin-top: 1.6rem;
    font-size: ${theme.font.sizes.xsmall};
    color: ${theme.colors.crimson};
    text-align: center;
  `}
`;
