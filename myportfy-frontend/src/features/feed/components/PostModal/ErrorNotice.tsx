import * as Styled from './styles';

type ErrorNoticeProps = {
  errors: string | null;
  emailConfirmationPending: boolean;
  resendState: 'idle' | 'sending' | 'sent';
  onResend: () => void;
};

/** Aviso de erro do formulário, com reenvio do e-mail de confirmação. */
export const ErrorNotice = ({
  errors,
  emailConfirmationPending,
  resendState,
  onResend,
}: ErrorNoticeProps) => {
  if (!errors) return null;
  return (
    <Styled.ErrorBox>
      <Styled.ErrorMessage role="alert">{errors}</Styled.ErrorMessage>
      {emailConfirmationPending && (
        <Styled.ResendButton
          type="button"
          disabled={resendState !== 'idle'}
          onClick={onResend}
        >
          {resendState === 'sending'
            ? 'Reenviando...'
            : resendState === 'sent'
              ? 'E-mail de confirmação reenviado'
              : 'Reenviar e-mail de confirmação'}
        </Styled.ResendButton>
      )}
    </Styled.ErrorBox>
  );
};
