import { useEffect, useRef, useState, type ReactNode } from 'react';

import { Link, useParams } from 'react-router-dom';

import email from '../../../../assets/images/email.svg';
import emailDark from '../../../../assets/images/email-dark.svg';
import { useThemedArt } from '../../../../shared/ui/ThemedArt';
import { AuthLayout } from '../AuthLayout';
import * as Styled from '../Reactivate/styles';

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

  return (
    <AuthLayout
      illustration={illustration}
      illustrationAlt="Ilustração de e-mail"
      welcomeTitle="Quase lá"
      welcomeText="Estamos validando o seu link."
    >
      <Styled.ReactivateContainer>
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
            <Styled.SwitchText>
              <Link to={successLink.to}>{successLink.label}</Link>
            </Styled.SwitchText>
          </>
        )}
        {state === 'failed' && (
          <>
            <Styled.FormH1>{failureTitle}</Styled.FormH1>
            <Styled.FormSubtitle>{failureText}</Styled.FormSubtitle>
            <Styled.SwitchText>
              {failureLinks.map((link) => (
                <span key={link.to}>
                  <Link to={link.to}>{link.label}</Link>
                  {' · '}
                </span>
              ))}
              <Link to="/signin">Voltar para entrar</Link>
            </Styled.SwitchText>
          </>
        )}
      </Styled.ReactivateContainer>
    </AuthLayout>
  );
};
