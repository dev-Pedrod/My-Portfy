import * as Styled from '../../components/account/styles';

type EmailConfirmationCardProps = {
  email?: string | null;
  confirmed: boolean | null;
  resent: boolean;
  resending: boolean;
  onResend: () => void;
};

/** Card de confirmação de e-mail, com reenvio quando pendente. */
export const EmailConfirmationCard = ({
  email,
  confirmed,
  resent,
  resending,
  onResend,
}: EmailConfirmationCardProps) => (
  <Styled.Card>
    <Styled.CardTitle>Confirmação de e-mail</Styled.CardTitle>
    {confirmed === true ? (
      <>
        <Styled.CardText>
          Seu e-mail <strong>{email}</strong> está confirmado.
        </Styled.CardText>
        <Styled.StatusBadge $confirmed>E-mail confirmado</Styled.StatusBadge>
      </>
    ) : (
      <>
        <Styled.CardText>
          {confirmed === false
            ? `Seu e-mail ${email ?? ''} ainda não foi confirmado. Você já navega e lê tudo por aqui; confirme para publicar, comentar e interagir.`
            : 'Se você ainda não confirmou seu e-mail, reenvie a confirmação para publicar, comentar e interagir.'}
        </Styled.CardText>
        {confirmed === false && (
          <p>
            <Styled.StatusBadge $confirmed={false}>
              E-mail não confirmado
            </Styled.StatusBadge>
          </p>
        )}
        {resent && (
          <Styled.SuccessMessage role="status">
            Enviamos um novo e-mail de confirmação para {email}. Confira sua
            caixa de entrada.
          </Styled.SuccessMessage>
        )}
        <Styled.SecondaryButton
          type="button"
          onClick={onResend}
          disabled={resending}
          aria-busy={resending || undefined}
        >
          {resending ? 'Reenviando...' : 'Reenviar e-mail de confirmação'}
        </Styled.SecondaryButton>
      </>
    )}
  </Styled.Card>
);
