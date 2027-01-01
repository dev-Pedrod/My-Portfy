import { useEffect, useState, type ReactNode } from 'react';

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
  /** Estado inicial (#1225): a página pede a confirmação explícita
   *  antes de consumir o token. */
  confirmTitle: string;
  confirmText: ReactNode;
  confirmLabel: string;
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
 * (/confirmar-email/:token e os links da troca, #1057): mostra a
 * confirmação e só consome o token no clique explícito do botão
 * (#1225) — abrir a página não muda nada, para scanner de e-mail
 * e antivírus não gastarem o token ao pré-abrir o link. Depois do
 * clique, mostra carregando, sucesso ou erro com saída.
 */
export const TokenLanding = ({
  pageTitle,
  call,
  confirmTitle,
  confirmText,
  confirmLabel,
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
  const [state, setState] = useState<'confirm' | 'loading' | 'done' | 'failed'>(
    token ? 'confirm' : 'failed',
  );

  useEffect(() => {
    document.title = pageTitle;
    window.scrollTo(0, 0);
  }, [pageTitle]);

  const confirm = () => {
    if (!token || state !== 'confirm') {
      return;
    }
    setState('loading');
    call(token)
      .then(() => {
        onSuccess?.();
        setState('done');
      })
      .catch(() => setState('failed'));
  };

  const welcome =
    state === 'done'
      ? { title: 'Tudo certo!', text: 'Pode voltar para o My Portfy.' }
      : state === 'failed'
        ? { title: 'Não deu certo', text: 'O link não vale mais.' }
        : state === 'confirm'
          ? { title: 'Quase lá', text: 'Confirme para concluir.' }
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
        {state === 'confirm' && (
          <>
            <Styled.FormH1>{confirmTitle}</Styled.FormH1>
            <Styled.FormSubtitle>{confirmText}</Styled.FormSubtitle>
            <Own.ActionButton type="button" onClick={confirm}>
              {confirmLabel}
            </Own.ActionButton>
          </>
        )}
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
