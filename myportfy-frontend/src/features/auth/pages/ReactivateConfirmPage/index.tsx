import { useEffect, useRef, useState } from 'react';

import { Link, useSearchParams } from 'react-router-dom';

import email from '../../../../assets/images/email.svg';
import emailDark from '../../../../assets/images/email-dark.svg';
import { useThemedArt } from '../../../../shared/ui/ThemedArt';
import { AuthLayout } from '../../components/AuthLayout';
import * as Styled from '../../components/Reactivate/styles';
import { reactivateUser } from '../../api/auth';

type State = 'loading' | 'done' | 'failed';

/**
 * Retorno do link de reativacao (#763): valida o token de uso
 * unico no back e mostra o desfecho. O token so pode ser consumido
 * uma vez — a guarda por ref impede a chamada dupla do StrictMode
 * de transformar um sucesso em erro.
 */
export const ReactivateConfirmPage = () => {
  const illustration = useThemedArt(email, emailDark);
  const [params] = useSearchParams();
  const [state, setState] = useState<State>('loading');
  const calledRef = useRef(false);

  useEffect(() => {
    document.title = 'Reativar conta | MyPortfy';
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    if (calledRef.current) {
      return;
    }
    calledRef.current = true;
    const token = params.get('token');
    if (!token) {
      setState('failed');
      return;
    }
    reactivateUser(token)
      .then(() => setState('done'))
      .catch(() => setState('failed'));
  }, [params]);

  return (
    <AuthLayout
      illustration={illustration}
      illustrationAlt="Ilustração de reativação de conta por e-mail"
      welcomeTitle="Quase lá"
      welcomeText="Estamos confirmando o seu retorno."
    >
      <Styled.ReactivateContainer>
        {state === 'loading' && (
          <>
            <Styled.FormH1>Reativando sua conta…</Styled.FormH1>
            <Styled.FormSubtitle>Só um instante.</Styled.FormSubtitle>
          </>
        )}
        {state === 'done' && (
          <>
            <Styled.FormH1>Sua conta foi reativada!</Styled.FormH1>
            <Styled.FormSubtitle>
              Que bom te ver de novo. Suas sessões antigas não voltam — é só
              entrar com a sua senha.
            </Styled.FormSubtitle>
            <Styled.SwitchText>
              <Link to="/signin">Entrar agora</Link>
            </Styled.SwitchText>
          </>
        )}
        {state === 'failed' && (
          <>
            <Styled.FormH1>Este link não vale mais</Styled.FormH1>
            <Styled.FormSubtitle>
              Ele pode ter expirado (vale 1 hora), já ter sido usado ou a janela
              de 30 dias ter fechado. Você pode pedir um link novo enquanto
              estiver no prazo.
            </Styled.FormSubtitle>
            <Styled.SwitchText>
              <Link to="/reativar-conta">Pedir um link novo</Link>
              {' · '}
              <Link to="/signin">Voltar para entrar</Link>
            </Styled.SwitchText>
          </>
        )}
      </Styled.ReactivateContainer>
    </AuthLayout>
  );
};
