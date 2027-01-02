import { useEffect, useRef, useState, type ReactNode } from 'react';

import { useParams } from 'react-router-dom';

import email from '../../../../assets/images/email.svg';
import emailDark from '../../../../assets/images/email-dark.svg';
import { useThemedArt } from '../../../../shared/ui/ThemedArt';
import { AuthLayout } from '../AuthLayout';
import * as Styled from '../Reactivate/styles';
import * as Own from './styles';

type TokenLandingProps = {
  /** Título da aba do navegador. */
  pageTitle: string;
  /** Chamada ao endpoint do link (uso único) com o token da URL. */
  call: (token: string) => Promise<unknown>;
  loadingTitle: string;
  successTitle: string;
  successText: ReactNode;
  /** Destino principal depois do sucesso (feed, entrar...). */
  successLink: { to: string; label: string };
  /** Efeito pós-sucesso (ex.: invalidar o "me" ao confirmar a conta). */
  onSuccess?: () => void;
  failureTitle: string;
  failureText: ReactNode;
  /** Saídas do erro além de entrar (ex.: reenviar, pedir link novo). */
  failureLinks?: { to: string; label: string }[];
};

/**
 * Página de retorno de um link de e-mail com token na URL
 * (/confirmar-email/:token e os links da troca, #1057): valida o
 * token no back e mostra carregando, sucesso ou erro com saída.
 * A guarda por ref impede a chamada dupla do StrictMode de
 * transformar um sucesso (token de uso único) em erro — o mesmo
 * cuidado da página de reativação.
 */
export const TokenLanding = ({
  pageTitle,
  call,
  loadingTitle,
  successTitle,
  successText,
  successLink,
  onSuccess,
  failureTitle,
  failureText,
  failureLinks = [],
}: TokenLandingProps) => {
  const illustration = useThemedArt(email, emailDark);
  const { token } = useParams();
  const [state, setState] = useState<'loading' | 'done' | 'failed'>('loading');
  const calledRef = useRef(false);

  useEffect(() => {
    document.title = pageTitle;
    window.scrollTo(0, 0);
  }, [pageTitle]);

  useEffect(() => {
    if (calledRef.current) {
      return;
    }
    calledRef.current = true;
    if (!token) {
      setState('failed');
      return;
    }
    call(token)
      .then(() => {
        onSuccess?.();
        setState('done');
      })
      .catch(() => setState('failed'));
    // A chamada acontece uma única vez por montagem (uso único).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const welcome =
    state === 'done'
      ? { title: 'Tudo certo!', text: 'Pode voltar para o My Portfy.' }
      : state === 'failed'
        ? { title: 'Não deu certo', text: 'O link não vale mais.' }
        : { title: 'Quase lá', text: 'Estamos validando o seu link.' };

  return (
    <AuthLayout
      illustration={illustration}
      illustrationAlt="Ilustração de e-mail"
      welcomeTitle={welcome.title}
      welcomeText={welcome.text}
    >
      <Styled.ReactivateContainer>
        <Own.LandingArt src={illustration} alt="" aria-hidden="true" />
        {state === 'loading' && (
          <>
            <Styled.FormH1>{loadingTitle}</Styled.FormH1>
            <Styled.FormSubtitle>Só um instante.</Styled.FormSubtitle>
          </>
        )}
        {state === 'done' && (
          <>
            <Styled.FormH1>{successTitle}</Styled.FormH1>
            <Styled.FormSubtitle>{successText}</Styled.FormSubtitle>
            <Own.ActionLink to={successLink.to}>
              {successLink.label}
            </Own.ActionLink>
          </>
        )}
        {state === 'failed' && (
          <>
            <Styled.FormH1>{failureTitle}</Styled.FormH1>
            <Styled.FormSubtitle>{failureText}</Styled.FormSubtitle>
            {failureLinks.length > 0 && (
              <Own.ActionLink to={failureLinks[0].to}>
                {failureLinks[0].label}
              </Own.ActionLink>
            )}
            <Styled.SwitchText>
              {failureLinks.slice(1).map((link) => (
                <span key={link.to}>
                  <Own.TextLink to={link.to}>{link.label}</Own.TextLink>
                  {' · '}
                </span>
              ))}
              <Own.TextLink to="/signin">Voltar para entrar</Own.TextLink>
            </Styled.SwitchText>
          </>
        )}
      </Styled.ReactivateContainer>
    </AuthLayout>
  );
};
