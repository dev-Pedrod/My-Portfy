import { useEffect, useRef, useState, type FormEvent } from 'react';
import { FaEye, FaEyeSlash } from 'react-icons/fa';
import { useSearchParams } from 'react-router-dom';

import { getApiErrorMessage } from '../../../../shared/api/api-error';
import { validateEmail } from '../../../../shared/lib/validation';
import type { User } from '../../../../shared/types/user';
import { useToast } from '../../../../shared/ui/toast';
import {
  useCancelEmailChange,
  useRequestEmailChange,
} from '../../hooks/useProfile';
import type { EmailChangeResponse } from '../../api/user';
import * as Styled from '../account/styles';
import { SectionCard } from './styles';

/**
 * Seção de e-mail das Configurações (#1057): mostra o e-mail
 * atual, abre a troca pendente (novo e-mail + senha atual) e
 * acompanha o estado dela até concluir ou cancelar. A troca só
 * vale pelo(s) link(s): sem confirmação, o link vai ao e-mail
 * novo; com confirmação, o link no e-mail atual libera primeiro.
 */
export const EmailChangeSection = ({ account }: { account: User | null }) => {
  const { showToast } = useToast();
  const requestMutation = useRequestEmailChange();
  const cancelMutation = useCancelEmailChange();
  const [formOpen, setFormOpen] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [started, setStarted] = useState<EmailChangeResponse | null>(null);

  const pendingEmail = account?.pendingEmail;
  const step = account?.emailChangeStep;

  const [searchParams, setSearchParams] = useSearchParams();
  const sectionRef = useRef<HTMLElement>(null);
  const intentHandled = useRef(false);

  // Intenção do aviso de e-mail não confirmado (#1071): o link
  // "Trocar e-mail" do aviso chega com ?abrir=troca-email, e a
  // seção abre o formulário e rola até si, uma única vez. O
  // marcador sai da URL ao ser consumido: trocar de aba e voltar
  // não reabre nem rola de novo, e os caminhos normais para as
  // Configurações seguem com a seção fechada, sem rolagem.
  useEffect(() => {
    if (intentHandled.current) return;
    if (searchParams.get('abrir') !== 'troca-email') return;
    intentHandled.current = true;
    if (!pendingEmail) {
      setFormOpen(true);
    }
    const next = new URLSearchParams(searchParams);
    next.delete('abrir');
    setSearchParams(next, { replace: true });
    // Dois frames: a troca de página zera a rolagem no primeiro
    // (#841), e a rolagem até a seção precisa ser a última escrita
    // para a tela parar nela. A rolagem forçada é só desta
    // navegação com intenção; a preservação entre abas (#1069)
    // segue valendo para a navegação comum.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        sectionRef.current?.scrollIntoView?.({
          behavior: 'smooth',
          block: 'start',
        });
      });
    });
  }, [pendingEmail, searchParams, setSearchParams]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    // Validação no front (#1072): e-mail inválido ou campo vazio
    // não sai em requisição; o back segue como segunda linha.
    const trimmedEmail = newEmail.trim();
    if (!trimmedEmail) {
      setFormError('Informe seu e-mail.');
      return;
    }
    if (validateEmail(trimmedEmail)) {
      setFormError('Informe um e-mail válido.');
      return;
    }
    if (!currentPassword) {
      setFormError('Informe sua senha atual.');
      return;
    }

    try {
      const response = await requestMutation.mutateAsync({
        newEmail: trimmedEmail,
        currentPassword,
      });
      setStarted(response);
      setFormOpen(false);
      setNewEmail('');
      setCurrentPassword('');
    } catch (error) {
      setFormError(
        getApiErrorMessage(
          error,
          'Não foi possível iniciar a troca de e-mail. Tente novamente.',
        ),
      );
    }
  };

  const handleCancel = async () => {
    try {
      await cancelMutation.mutateAsync();
      setStarted(null);
      showToast('Troca de e-mail cancelada.', true);
    } catch (error) {
      showToast(
        getApiErrorMessage(error, 'Não foi possível cancelar a troca.'),
        false,
      );
    }
  };

  const pendingText =
    step === 'AWAITING_RELEASE'
      ? 'Enviamos o link de liberação para o seu e-mail atual. Depois de liberar, o link de confirmação vai ao e-mail novo.'
      : account?.emailConfirmed
        ? 'Liberação feita. Enviamos o link de confirmação ao e-mail novo: é esse clique que faz a troca valer.'
        : 'Enviamos o link de confirmação ao e-mail novo: é esse clique que faz a troca valer e já confirma a conta.';

  return (
    <SectionCard ref={sectionRef}>
      <Styled.CardTitle>E-mail</Styled.CardTitle>
      <Styled.CardText>
        {account?.emailConfirmed
          ? 'Seu e-mail está confirmado.'
          : 'Seu e-mail ainda não foi confirmado.'}{' '}
        A troca só vale quando você conclui pelo link que enviamos; até lá, seu
        login e seus avisos seguem no e-mail atual (o endereço está no cartão
        Conta, acima). Suas contas conectadas não são afetadas.
      </Styled.CardText>

      {pendingEmail ? (
        <>
          <Styled.CardText>
            Troca pendente para <strong>{pendingEmail}</strong>. {pendingText}
          </Styled.CardText>
          <Styled.SecondaryButton
            type="button"
            onClick={() => void handleCancel()}
            disabled={cancelMutation.isPending}
            aria-busy={cancelMutation.isPending || undefined}
          >
            {cancelMutation.isPending
              ? 'Cancelando...'
              : 'Cancelar troca de e-mail'}
          </Styled.SecondaryButton>
        </>
      ) : (
        <>
          {started && (
            <Styled.SuccessMessage role="status">
              {started.step === 'AWAITING_RELEASE'
                ? `Enviamos o link de liberação para ${started.destinationEmail}.`
                : `Enviamos o link de confirmação para ${started.destinationEmail}.`}
            </Styled.SuccessMessage>
          )}
          {formOpen ? (
            <Styled.Form onSubmit={handleSubmit} noValidate>
              {formError && (
                <Styled.FormError role="alert">{formError}</Styled.FormError>
              )}
              <Styled.FormLabel htmlFor="email-change-new">
                Novo e-mail
              </Styled.FormLabel>
              <Styled.DivInput>
                <Styled.FormInput
                  id="email-change-new"
                  name="newEmail"
                  type="email"
                  autoComplete="email"
                  value={newEmail}
                  onChange={(event) => setNewEmail(event.target.value)}
                />
              </Styled.DivInput>
              <Styled.FormLabel htmlFor="email-change-password">
                Senha atual
              </Styled.FormLabel>
              <Styled.DivInput>
                <Styled.FormInput
                  id="email-change-password"
                  name="currentPassword"
                  type={passwordVisible ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                />
                <Styled.TogglePassword
                  type="button"
                  onClick={() => setPasswordVisible((value) => !value)}
                  aria-label={
                    passwordVisible
                      ? 'Ocultar senha atual'
                      : 'Mostrar senha atual'
                  }
                  aria-pressed={passwordVisible}
                >
                  {passwordVisible ? (
                    <FaEyeSlash aria-hidden="true" />
                  ) : (
                    <FaEye aria-hidden="true" />
                  )}
                </Styled.TogglePassword>
              </Styled.DivInput>
              <Styled.PrimaryButton
                type="submit"
                disabled={requestMutation.isPending}
                aria-busy={requestMutation.isPending || undefined}
              >
                {requestMutation.isPending
                  ? 'Enviando...'
                  : 'Enviar link da troca'}
              </Styled.PrimaryButton>
              <Styled.SecondaryButton
                type="button"
                onClick={() => setFormOpen(false)}
              >
                Voltar
              </Styled.SecondaryButton>
            </Styled.Form>
          ) : (
            <Styled.SecondaryButton
              type="button"
              onClick={() => {
                setStarted(null);
                setFormError(null);
                setFormOpen(true);
              }}
            >
              Trocar e-mail
            </Styled.SecondaryButton>
          )}
        </>
      )}
    </SectionCard>
  );
};
