import { useEffect, useState } from 'react';

import { Link, useSearchParams } from 'react-router-dom';

import email from '../../../../assets/images/email.svg';
import emailDark from '../../../../assets/images/email-dark.svg';
import { useThemedArt } from '../../../../shared/ui/ThemedArt';
import { AuthLayout } from '../../components/AuthLayout';
import * as Styled from '../../components/Reactivate/styles';
import { ActionButton } from '../../components/TokenLanding/styles';
import { reactivateUser } from '../../api/auth';

type State = 'confirm' | 'loading' | 'done' | 'failed';

/**
 * Retorno do link de reativacao (#763): a página pede a
 * confirmação explícita e só então consome o token de uso unico
 * no back (#1225) — abrir a página não reativa nada, para scanner
 * de e-mail não gastar o token. Depois do clique, mostra o
 * desfecho.
 */
export const ReactivateConfirmPage = () => {
  const illustration = useThemedArt(email, emailDark);
  const [params] = useSearchParams();
  const token = params.get('token');
  const [state, setState] = useState<State>(token ? 'confirm' : 'failed');

  useEffect(() => {
    document.title = 'Reativar conta | MyPortfy';
    window.scrollTo(0, 0);
  }, []);

  const confirm = () => {
    if (!token || state !== 'confirm') {
      return;
    }
    setState('loading');
    reactivateUser(token)
      .then(() => setState('done'))
      .catch(() => setState('failed'));
  };

  return (
    <AuthLayout
      illustration={illustration}
      illustrationAlt="Ilustração de reativação de conta por e-mail"
      welcomeTitle="Quase lá"
      welcomeText={
        state === 'confirm'
          ? 'Confirme para concluir.'
          : 'Estamos confirmando o seu retorno.'
      }
    >
      <Styled.ReactivateContainer>
        {state === 'confirm' && (
          <>
            <Styled.FormH1>Reativar sua conta</Styled.FormH1>
            <Styled.FormSubtitle>
              Toque no botão para reativar sua conta e voltar a entrar.
            </Styled.FormSubtitle>
            <ActionButton type="button" onClick={confirm}>
              Reativar minha conta
            </ActionButton>
          </>
        )}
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
              Que bom te ver de novo. Suas sessões antigas não voltam. É só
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
