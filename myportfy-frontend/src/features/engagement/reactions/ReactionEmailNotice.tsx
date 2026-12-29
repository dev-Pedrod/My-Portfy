import styled, { css } from 'styled-components';

import { EMAIL_CONFIRMATION_MESSAGES, EmailNoticeBox } from '../../auth';
import { useReactionQueueOptional } from './ReactionQueueContext';

/**
 * Aviso inline de e-mail não confirmado na superfície do post:
 * desde a #1068 ele dispara no clique barrado (a reação nem
 * entra na fila), além do 403 do lote, que segue como rede de
 * segurança. A caixa (formato, reenvio, fechar) é a
 * compartilhada da escrita, com o texto de interagir.
 */
export const ReactionEmailNotice = () => {
  const queue = useReactionQueueOptional();

  if (!queue?.emailConfirmationNotice) return null;

  return (
    <Wrap>
      <EmailNoticeBox
        message={EMAIL_CONFIRMATION_MESSAGES.interact}
        onDismiss={queue.dismissEmailConfirmationNotice}
      />
    </Wrap>
  );
};

const Wrap = styled.div`
  ${({ theme }) => css`
    margin: 0.8rem 2rem 0 6.4rem;
    @media (max-width: 820px) {
      margin: 0.8rem 1.6rem 0;
    }
  `}
`;
