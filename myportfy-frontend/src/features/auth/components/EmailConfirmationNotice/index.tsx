import { useState } from 'react';

import { Link } from 'react-router-dom';

import emailIllustration from '../../../../assets/images/email.svg';
import emailIllustrationDark from '../../../../assets/images/email-dark.svg';
import { useThemedArt } from '../../../../shared/ui/ThemedArt';
import { useCurrentUser } from '../../../profile/hooks/useProfile';
import { useResendConfirmationEmail } from '../../hooks/useAuthMutations';
import * as Styled from './styles';

/**
 * Aviso amigável de e-mail não confirmado (#1057): a leitura é
 * livre sem confirmação — o aviso fica POR CIMA do conteúdo, sem
 * bloquear nada, dizendo para onde o link foi e oferecendo
 * reenviar ou trocar o e-mail (nas Configurações). Some sozinho
 * quando a conta confirma (o "me" recarrega) e para quem já
 * confirmou nem aparece. Substitui o cartão bloqueante da #1052.
 */
export const EmailConfirmationNotice = () => {
  const { data: currentUser } = useCurrentUser();
  const illustration = useThemedArt(emailIllustration, emailIllustrationDark);
  const resendMutation = useResendConfirmationEmail();
  const [resent, setResent] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!currentUser || currentUser.emailConfirmed !== false) {
    return null;
  }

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
    <Styled.Notice>
      <Styled.Illustration
        src={illustration}
        alt=""
        aria-hidden="true"
        width={72}
        height={72}
      />
      <Styled.Text>
        Enviamos o link para <strong>{currentUser.email}</strong>. Confere
        também a caixa de spam. Sem confirmar, você navega e lê tudo por aqui,
        mas ainda não consegue publicar, comentar nem interagir.
      </Styled.Text>
      {resent && (
        <Styled.Success role="status">
          Pronto, enviamos um novo link para {currentUser.email}. Confira sua
          caixa de entrada e a caixa de spam.
        </Styled.Success>
      )}
      {failed && (
        <Styled.Error role="alert">
          Não foi possível reenviar o e-mail de confirmação. Tente novamente.
        </Styled.Error>
      )}
      <Styled.Actions>
        <Styled.ResendButton
          type="button"
          onClick={() => void handleResend()}
          disabled={resendMutation.isPending}
          aria-busy={resendMutation.isPending || undefined}
        >
          {resendMutation.isPending ? 'Reenviando...' : 'Reenviar e-mail'}
        </Styled.ResendButton>
        <Styled.ChangeEmailLink to="/settings?abrir=troca-email">
          Trocar e-mail
        </Styled.ChangeEmailLink>
      </Styled.Actions>
    </Styled.Notice>
  );
};
