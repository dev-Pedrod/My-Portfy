import type { ChangeEvent } from 'react';

import type { UserError } from '../../../../shared/types/user';
import type { UsernameAvailabilityState } from '../../hooks/useUsernameAvailability';
import type { SignupForm } from './signup-form';
import * as Styled from './styles';

type AccountFieldsProps = {
  data: SignupForm;
  errors: UserError;
  onChange: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => void;
  usernameAvailability?: UsernameAvailabilityState;
};

/** Campos da conta: e-mail, nome, usuário, nascimento e gênero. */
export const AccountFields = ({
  data,
  errors,
  onChange,
  usernameAvailability = 'idle',
}: AccountFieldsProps) => (
  <>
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

    <Styled.FormLabel htmlFor="fullName">Nome*</Styled.FormLabel>
    <Styled.DivInput $hasError={errors.fullName != null}>
      <Styled.Personicon aria-hidden="true" />
      <Styled.FormInput
        id="fullName"
        type="text"
        minLength={2}
        maxLength={55}
        required
        name="fullName"
        autoComplete="name"
        placeholder="Nome Completo"
        value={data.fullName}
        aria-invalid={errors.fullName != null || undefined}
        aria-describedby={errors.fullName ? 'fullName-error' : undefined}
        onChange={onChange}
      />
    </Styled.DivInput>
    <Styled.ErrorMessage
      id="fullName-error"
      role={errors.fullName ? 'alert' : undefined}
    >
      {errors.fullName}
    </Styled.ErrorMessage>

    <Styled.FormLabel htmlFor="username">Nome de usuário*</Styled.FormLabel>
    <Styled.DivInput $hasError={errors.username != null}>
      <Styled.UsernameIcon aria-hidden="true" />
      <Styled.FormInput
        id="username"
        type="text"
        required
        minLength={2}
        maxLength={16}
        name="username"
        autoComplete="username"
        placeholder="Nome de usuário"
        value={data.username}
        aria-invalid={errors.username != null || undefined}
        aria-describedby={errors.username ? 'username-error' : undefined}
        onChange={onChange}
      />
    </Styled.DivInput>
    <Styled.ErrorMessage
      id="username-error"
      role={errors.username ? 'alert' : undefined}
    >
      {errors.username}
    </Styled.ErrorMessage>
    {!errors.username && usernameAvailability === 'checking' && (
      <Styled.AvailabilityHint $state="checking">
        Verificando disponibilidade do nome...
      </Styled.AvailabilityHint>
    )}
    {!errors.username && usernameAvailability === 'available' && (
      <Styled.AvailabilityHint $state="available">
        @{data.username.trim().toLowerCase()} está livre.
      </Styled.AvailabilityHint>
    )}
    {!errors.username && usernameAvailability === 'taken' && (
      <Styled.AvailabilityHint $state="taken" role="alert">
        Este nome de usuário já está em uso.
      </Styled.AvailabilityHint>
    )}
  </>
);
