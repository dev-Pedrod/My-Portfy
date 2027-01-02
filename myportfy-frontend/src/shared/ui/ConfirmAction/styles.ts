import styled, { css, keyframes } from 'styled-components';
import { AiOutlineLoading3Quarters } from 'react-icons/ai';

import {
  ghostButtonStyles,
  primaryButtonStyles,
} from '../styles/button-styles';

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

export const Overlay = styled.div`
  position: fixed;
  inset: 0;
  background: ${({ theme }) => theme.colors.overlay};
  /* Camada mais alta da aplicação: a confirmação abre por cima de
     qualquer modal aberto (o detalhe da publicação é 100). */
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
    text-align: center;
    animation: ${riseIn} 0.18s ease-out;

    @media (prefers-reduced-motion: reduce) {
      animation: none;
    }

    /* Celular: folha de baixo pra cima (#701), na linguagem do
       painel de notificações mobile — colada nas bordas de baixo,
       raio só no topo, alça central e safe-area embaixo. */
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

export const IconBadge = styled.span<{ $tone: 'danger' | 'neutral' }>`
  ${({ theme, $tone }) => css`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 5.6rem;
    height: 5.6rem;
    border-radius: 50%;
    background: ${$tone === 'danger' ? theme.colors.dangerIconSurface : theme.colors.mintSoft};
    color: ${$tone === 'danger' ? theme.colors.crimson : theme.colors.mintDark};

    svg {
      width: 2.6rem;
      height: 2.6rem;
    }
  `}
`;

export const Title = styled.p`
  ${({ theme }) => css`
    margin-top: 1.6rem;
    font-family: ${theme.font.family.heading};
    font-size: 1.8rem;
    font-weight: ${theme.font.weight.bold};
    color: ${theme.colors.navy};
    white-space: pre-line;
    overflow-wrap: anywhere;
  `}
`;

export const Description = styled.p`
  ${({ theme }) => css`
    margin-top: 0.8rem;
    font-size: ${theme.font.sizes.xsmall};
    color: ${theme.colors.textMuted};
    line-height: 1.5;
    white-space: pre-line;
  `}
`;

export const Actions = styled.div`
  display: flex;
  justify-content: center;
  gap: 1.2rem;
  margin-top: 2.4rem;

  /* Na folha, as ações empilham em largura total: Confirmar em
     cima, Cancelar como texto embaixo — mas a ordem do DOM (e do
     foco) continua Cancelar primeiro, por isso o column-reverse. */
  @media ${({ theme }) => theme.media.lteMedium} {
    flex-direction: column-reverse;
    align-items: stretch;
  }
`;

export const CancelButton = styled.button`
  ${ghostButtonStyles('medium')}
`;

export const ConfirmButton = styled.button<{ $tone: 'danger' | 'neutral' }>`
  ${({ theme, $tone }) =>
    $tone === 'danger'
      ? css`
          ${primaryButtonStyles('medium')}
          background: ${theme.colors.crimson};
          color: ${theme.colors.onDark};

          &:hover:not(:disabled) {
            background: ${theme.colors.crimsonHover};
          }
        `
      : primaryButtonStyles('medium')}
`;

export const Spinner = styled(AiOutlineLoading3Quarters)`
  width: 1.8rem;
  height: 1.8rem;
  animation: loop 1s infinite linear;

  @keyframes loop {
    from {
      transform: rotate(0deg);
    }
    to {
      transform: rotate(360deg);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

export const ErrorMessage = styled.p`
  ${({ theme }) => css`
    margin-top: 1.6rem;
    font-size: ${theme.font.sizes.xsmall};
    color: ${theme.colors.crimson};
    text-align: center;
  `}
`;
