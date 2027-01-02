import type { ChangeEvent } from 'react';

import type { UserError } from '../../../../shared/types/user';
import type { UsernameAvailabilityState } from '../../hooks/useUsernameAvailability';
import type { SignupForm } from './signup-form';
import * as Styled from './styles';
import * as Wizard from './wizard-styles';

type StepAccountProps = {
  data: SignupForm;
  errors: UserError;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  usernameAvailability?: UsernameAvailabilityState;
};

type UsernameMessageProps = {
  error?: string | null;
  availability: UsernameAvailabilityState;
  username: string;
};

/**
 * Linha única de mensagem sob o campo de usuário (#923): o erro do
 * campo tem precedência; sem erro, a dica de disponibilidade (#588)
 * ocupa a mesma linha — e sem nenhum dos dois, a linha fica vazia
 * reservando a altura. Antes eram dois slots empilhados e a linha
 * vazia do erro empurrava a dica para longe do input.
 */
const UsernameMessage = ({
  error,
  availability,
  username,
}: UsernameMessageProps) => {
  if (error) {
    return (
      <Styled.ErrorMessage id="username-error" role="alert">
        {error}
      </Styled.ErrorMessage>
    );
  }
  if (availability === 'checking') {
    return (
      <Styled.AvailabilityHint $state="checking">
        Verificando disponibilidade do nome...
      </Styled.AvailabilityHint>
    );
  }
  if (availability === 'available') {
    return (
      <Styled.AvailabilityHint $state="available">
        @{username} está livre.
      </Styled.AvailabilityHint>
    );
  }
  if (availability === 'taken') {
    return (
      <Styled.AvailabilityHint $state="taken" role="alert">
        Este nome de usuário já está em uso.
      </Styled.AvailabilityHint>
    );
  }
  return <Styled.ErrorMessage id="username-error" />;
};

/**
 * Etapa 2 — Sua conta (#586): e-mail e nome de usuário com o @ fixo
 * no campo, a dica de disponibilidade da #588 e a prévia viva do
 * endereço do portfólio.
 */
export const StepAccount = ({
  data,
  errors,
  onChange,
  usernameAvailability = 'idle',
}: StepAccountProps) => {
  const username = data.username.trim().toLowerCase();
  return (
    <Wizard.StepSlide>
      <Styled.FormLabel htmlFor="email">E-mail*</Styled.FormLabel>
      <Styled.DivInput $hasError={errors.email != null}>
        <Styled.EmailIcon aria-hidden="true" />
        <Styled.FormInput
          id="email"
          type="email"
          required
          name="email"
          autoComplete="email"
          placeholder="E-mail"
          value={data.email}
          aria-invalid={errors.email != null || undefined}
          aria-describedby={errors.email ? 'email-error' : undefined}
          onChange={onChange}
        />
      </Styled.DivInput>
      <Styled.ErrorMessage
        id="email-error"
        role={errors.email ? 'alert' : undefined}
      >
        {errors.email}
      </Styled.ErrorMessage>

      <Styled.FormLabel htmlFor="username">Nome de usuário*</Styled.FormLabel>
      <Styled.DivInput $hasError={errors.username != null}>
        <Wizard.UsernamePrefix aria-hidden="true">@</Wizard.UsernamePrefix>
        <Styled.FormInput
          id="username"
          type="text"
          required
          minLength={2}
          maxLength={16}
          name="username"
          autoComplete="username"
          placeholder="usuario"
          value={data.username}
          aria-invalid={errors.username != null || undefined}
          aria-describedby={errors.username ? 'username-error' : undefined}
          onChange={onChange}
        />
      </Styled.DivInput>
      <UsernameMessage
        error={errors.username}
        availability={usernameAvailability}
        username={username}
      />
      <Wizard.PortfolioPreview>
        {username ? (
          <>
            É o endereço do seu portfólio:{' '}
            <strong>myportfy.app/p/{username}</strong>
          </>
        ) : (
          'É o endereço do seu portfólio: myportfy.app/p/usuario'
        )}
      </Wizard.PortfolioPreview>
    </Wizard.StepSlide>
  );
};
