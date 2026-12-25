import { useState, type FormEvent } from 'react';

import { Link } from 'react-router-dom';

import { getApiErrorMessage } from '../../../../shared/api/api-error';
import { useRequestReactivation } from '../../hooks/useAuthMutations';
import * as Styled from './styles';

/**
 * Pedido de reativacao (#763): a resposta do back e generica por
 * desenho (anti-enumeracao), entao a tela mostra a mesma mensagem
 * de sucesso exista ou nao conta excluida naquele e-mail.
 */
export const Reactivate = () => {
  const requestMutation = useRequestReactivation();
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    try {
      await requestMutation.mutateAsync(email.trim());
      setSent(true);
    } catch (requestError) {
      setError(
        getApiErrorMessage(
          requestError,
          'Ops! Houve um problema ao enviar o e-mail.',
        ),
      );
    }
  };

  return (
    <Styled.ReactivateContainer>
      <Styled.FormWrap>
        <Styled.FormContent>
          {sent ? (
            <>
              <Styled.FormH1>Verifique seu email</Styled.FormH1>
              <Styled.FormSubtitle>
                Se houver uma conta excluída com esse e-mail dentro do prazo de
                30 dias, enviamos o link para reativá-la. O link vale por 1
                hora.
              </Styled.FormSubtitle>
              <Styled.SwitchText>
                Lembrou a senha? <Link to="/signin">Voltar para entrar</Link>
              </Styled.SwitchText>
            </>
          ) : (
            <Styled.Form onSubmit={handleSubmit}>
              <Styled.FormH1>Digite o e-mail da conta excluída</Styled.FormH1>
              <Styled.FormSubtitle>
                Enviaremos um link para você voltar. A reativação só vale nos 30
                dias após a exclusão.
              </Styled.FormSubtitle>
              <Styled.DivInput $hasError={error != null}>
                <Styled.EmailIcon aria-hidden="true" />
                <Styled.FormInput
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="E-mail"
                  name="email"
                  value={email}
                  aria-label="E-mail"
                  aria-invalid={error != null || undefined}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </Styled.DivInput>

              <Styled.ErrorMessage role={error ? 'alert' : undefined}>
                {error}
              </Styled.ErrorMessage>

              <Styled.FormButton
                type="submit"
                disabled={requestMutation.isPending}
              >
                Enviar link de reativação
              </Styled.FormButton>

              <Styled.SwitchText>
                Lembrou a senha? <Link to="/signin">Voltar para entrar</Link>
              </Styled.SwitchText>
            </Styled.Form>
          )}
        </Styled.FormContent>
      </Styled.FormWrap>
    </Styled.ReactivateContainer>
  );
};
