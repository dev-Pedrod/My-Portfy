import styled, { css } from 'styled-components';

import { EMAIL_CONFIRMATION_MESSAGES, EmailNoticeBox } from '../../auth';
import { useFollowQueueOptional } from './FollowQueueContext';

/**
 * Aviso de e-mail não confirmado do seguir: desde a #1068 ele
 * dispara no clique barrado (o seguir nem entra na fila), além
 * do 403 do lote, que segue como rede de segurança. Como o
 * botão de seguir mora em superfícies variadas (perfil, listas,
 * sugestões, busca), o aviso é uma instância só, renderizada
 * pelo provider da fila em posição fixa. A caixa (formato,
 * reenvio, fechar) é a compartilhada da escrita, com o texto
 * de seguir.
 */
export const FollowEmailNotice = () => {
  const queue = useFollowQueueOptional();

  if (!queue?.emailConfirmationNotice) return null;

  return (
    <Positioner>
      <Card>
        <EmailNoticeBox
          message={EMAIL_CONFIRMATION_MESSAGES.follow}
          onDismiss={queue.dismissEmailConfirmationNotice}
        />
      </Card>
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
const Card = styled.div`
  ${({ theme }) => css`
    width: 100%;
    max-width: 56rem;
    border-radius: 1.2rem;
    box-shadow: ${theme.shadows.card};
    pointer-events: auto;
  `}
`;
