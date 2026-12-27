import { useState } from 'react';
import { FiX } from 'react-icons/fi';
import styled, { css } from 'styled-components';

import { useResendConfirmationEmail } from '../../auth';
import { MESSAGES } from '../../feed/components/PostModal/helpers';
import { useFollowQueueOptional } from './FollowQueueContext';

/**
 * Aviso inline de e-mail não confirmado disparado pelo 403 do lote
 * de seguir (#792): espelho do aviso da fila de reações (#788) —
 * mesmo texto e reenvio do PostModal. Como o botão de seguir mora
 * em superfícies variadas (perfil, listas, sugestões, busca), o
 * aviso é uma instância só, renderizada pelo provider da fila em
 * posição fixa, em vez de viver dentro de uma superfície.
 */
export const FollowEmailNotice = () => {
  const queue = useFollowQueueOptional();
  const resend = useResendConfirmationEmail();
  const [sent, setSent] = useState(false);

  if (!queue?.emailConfirmationNotice) return null;
  const { dismissEmailConfirmationNotice } = queue;

  const handleResend = () => {
    resend.mutate(undefined, { onSuccess: () => setSent(true) });
  };

  return (
    <Positioner>
      <Box role="alert">
        <Message>{MESSAGES.emailConfirmation}</Message>
        <Actions>
          <ResendButton
            type="button"
            disabled={resend.isPending || sent}
            onClick={handleResend}
          >
            {resend.isPending
              ? 'Reenviando...'
              : sent
                ? 'E-mail de confirmação reenviado'
                : 'Reenviar e-mail de confirmação'}
          </ResendButton>
          <DismissButton
            type="button"
            aria-label="Fechar aviso de confirmação de e-mail"
            onClick={dismissEmailConfirmationNotice}
          >
            <FiX aria-hidden="true" size={16} />
          </DismissButton>
        </Actions>
      </Box>
    </Positioner>
  );
};

const Positioner = styled.div`
  position: fixed;
  right: 1.6rem;
  bottom: 1.6rem;
  left: 1.6rem;
  z-index: 90;
  display: flex;
  justify-content: center;
  pointer-events: none;
`;
const Box = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.8rem 1.2rem;
    width: 100%;
    max-width: 56rem;
    padding: 1rem 1.2rem;
    border-radius: 1.2rem;
    background: ${theme.colors.mintSoft};
    box-shadow: ${theme.shadows.card};
    pointer-events: auto;
  `}
`;
const Message = styled.p`
  ${({ theme }) => css`
    flex: 1;
    min-width: 20rem;
    font-size: 1.35rem;
    line-height: 1.45;
    color: ${theme.colors.navy};
  `}
`;
const Actions = styled.div`
  display: flex;
  align-items: center;
  gap: 0.4rem;
`;
const ResendButton = styled.button`
  ${({ theme }) => css`
    min-height: 4rem;
    padding: 0 1.2rem;
    border: none;
    border-radius: ${theme.radii.pill};
    background: ${theme.colors.navySurface};
    color: ${theme.colors.onDark};
    font: inherit;
    font-size: 1.3rem;
    font-weight: 600;
    cursor: pointer;
    &:disabled {
      opacity: 0.65;
      cursor: default;
    }
  `}
`;
const DismissButton = styled.button`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 4rem;
    height: 4rem;
    border: none;
    border-radius: 50%;
    background: none;
    color: ${theme.colors.textMuted};
    cursor: pointer;
    &:hover {
      color: ${theme.colors.navy};
    }
  `}
`;
