import { useState } from 'react';
import { FiX } from 'react-icons/fi';
import styled, { css } from 'styled-components';

import { useResendConfirmationEmail } from '../hooks/useAuthMutations';

type EmailNoticeBoxProps = {
  /** Frase do aviso, nomeando a ação barrada (#1068). */
  message: string;
  onDismiss: () => void;
};

/**
 * Caixa do aviso de escrita sem e-mail confirmado (#1068):
 * formato único das superfícies que barram a escrita (reações,
 * seguir, comentários) — menta suave, X no canto superior
 * direito e o reenvio como texto sublinhado no canto inferior
 * direito, sem botão. Quem decide onde a caixa mora e quando
 * ela aparece é a superfície; aqui vivem o visual e o reenvio.
 */
export const EmailNoticeBox = ({ message, onDismiss }: EmailNoticeBoxProps) => {
  const resend = useResendConfirmationEmail();
  const [sent, setSent] = useState(false);

  const handleResend = () => {
    resend.mutate(undefined, { onSuccess: () => setSent(true) });
  };

  return (
    <Box role="alert">
      <DismissButton
        type="button"
        aria-label="Fechar aviso de confirmação de e-mail"
        onClick={onDismiss}
      >
        <FiX aria-hidden="true" size={16} />
      </DismissButton>
      <Message>{message}</Message>
      <ResendRow>
        <ResendText
          type="button"
          disabled={resend.isPending || sent}
          onClick={handleResend}
        >
          {resend.isPending
            ? 'Reenviando...'
            : sent
              ? 'E-mail de confirmação reenviado'
              : 'Reenviar e-mail de confirmação'}
        </ResendText>
      </ResendRow>
    </Box>
  );
};

const Box = styled.div`
  ${({ theme }) => css`
    position: relative;
    padding: 1.2rem 1.4rem;
    border-radius: 1.2rem;
    background: ${theme.colors.mintSoft};
  `}
`;
const Message = styled.p`
  ${({ theme }) => css`
    padding-right: 3rem;
    font-size: 1.35rem;
    line-height: 1.45;
    color: ${theme.colors.navy};
  `}
`;
const DismissButton = styled.button`
  ${({ theme }) => css`
    position: absolute;
    top: 0.6rem;
    right: 0.6rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 3.2rem;
    height: 3.2rem;
    border: none;
    border-radius: 50%;
    background: none;
    color: ${theme.colors.textMuted};
    cursor: pointer;
    &:hover {
      color: ${theme.colors.navy};
    }
    &:focus-visible {
      outline: 0.3rem solid ${theme.colors.focusRing};
      outline-offset: 0.2rem;
    }
  `}
`;
const ResendRow = styled.div`
  display: flex;
  justify-content: flex-end;
`;
const ResendText = styled.button`
  ${({ theme }) => css`
    margin-top: 1rem;
    padding: 0.4rem 0;
    border: none;
    background: none;
    color: ${theme.colors.navy};
    font: inherit;
    font-size: 1.35rem;
    font-weight: 600;
    text-decoration: underline;
    text-underline-offset: 0.3rem;
    cursor: pointer;
    &:disabled {
      opacity: 0.65;
      cursor: default;
    }
    &:focus-visible {
      outline: 0.3rem solid ${theme.colors.focusRing};
      outline-offset: 0.2rem;
    }
  `}
`;
