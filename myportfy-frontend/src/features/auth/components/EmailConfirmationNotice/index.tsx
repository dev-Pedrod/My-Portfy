import { useState } from 'react';

import { useResendConfirmationEmail } from '../../hooks/useAuthMutations';
import * as Styled from './styles';

/**
 * Estado das leituras barradas pelo gate de e-mail confirmado
 * (#598/#600): o servidor devolve 403 EMAIL_NOT_CONFIRMED e a tela
 * mostra o motivo com o reenvio, em vez do erro genérico de
 * carregamento — cujo "tentar novamente" nunca resolve (#1052).
 */
export const EmailConfirmationNotice = () => {
  const resendMutation = useResendConfirmationEmail();
  const [resent, setResent] = useState(false);
  const [failed, setFailed] = useState(false);

  const handleResend = async () => {
    setFailed(false);
    try {
      await resendMutation.mutateAsync();
      setResent(true);
    } catch {
      setFailed(true);
    }
  };

  return (
    <Styled.Notice role="alert">
      <Styled.Text>
        Você precisa confirmar seu e-mail para continuar. Confira sua caixa de
        entrada ou reenvie o e-mail de confirmação.
      </Styled.Text>
      {resent && (
        <Styled.Success role="status">
          Enviamos um novo e-mail de confirmação. Confira sua caixa de entrada.
        </Styled.Success>
      )}
      {failed && (
        <Styled.Error>
          Não foi possível reenviar o e-mail de confirmação. Tente novamente.
        </Styled.Error>
      )}
      <Styled.ResendButton
        type="button"
        onClick={() => void handleResend()}
        disabled={resendMutation.isPending}
        aria-busy={resendMutation.isPending || undefined}
      >
        {resendMutation.isPending
          ? 'Reenviando...'
          : 'Reenviar e-mail de confirmação'}
      </Styled.ResendButton>
    </Styled.Notice>
  );
};
