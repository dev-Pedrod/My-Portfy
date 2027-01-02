import type { ChangeEvent, FormEvent } from 'react';

import { todayISODate } from '../../../../shared/lib/validation';
import * as Styled from '../../components/account/styles';
import {
  BIOGRAPHY_MAX_LENGTH,
  GENDER_DESCRIPTION_MAX_LENGTH,
  isOtherGender,
  type ProfileErrors,
  type ProfileForm,
} from './profile-form';

type ProfileFormFieldsProps = {
  form: ProfileForm;
  errors: ProfileErrors;
  saving: boolean;
  onChange: (
    event: ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

/** Formulário de dados do perfil (usuário, e-mail, bio, nome, datas). */
export const ProfileFormFields = ({
  form,
  errors,
  saving,
  onChange,
  onSubmit,
}: ProfileFormFieldsProps) => (
  <Styled.Form onSubmit={onSubmit} noValidate>
    <Styled.FormLabel htmlFor="username">Nome de usuário*</Styled.FormLabel>
    <Styled.DivInput>
      <Styled.FormInput
        id="username"
        name="username"
        type="text"
        autoComplete="username"
        value={form.username}
        onChange={onChange}
      />
    </Styled.DivInput>
    <Styled.ErrorMessage>{errors.username}</Styled.ErrorMessage>

    <Styled.FormLabel htmlFor="email">E-mail</Styled.FormLabel>
    <Styled.DivInput>
      <Styled.FormInput
        id="email"
        name="email"
        type="email"
        autoComplete="email"
        value={form.email}
        disabled
        aria-describedby="email-change-hint"
      />
    </Styled.DivInput>
    <Styled.ErrorMessage id="email-change-hint">
      Para trocar o e-mail, use a seção de e-mail nas Configurações.
    </Styled.ErrorMessage>

    <Styled.FormLabel htmlFor="biography">Biografia</Styled.FormLabel>
    <Styled.DivInput>
      <Styled.FormTextarea
        id="biography"
        name="biography"
        maxLength={BIOGRAPHY_MAX_LENGTH}
        rows={4}
        value={form.biography}
        onChange={onChange}
      />
    </Styled.DivInput>
    <Styled.ErrorMessage>{errors.biography}</Styled.ErrorMessage>

    <Styled.FormLabel htmlFor="fullName">Nome completo*</Styled.FormLabel>
    <Styled.DivInput $hasError={Boolean(errors.fullName)}>
      <Styled.FormInput
        id="fullName"
        name="fullName"
        type="text"
        autoComplete="name"
        minLength={2}
        maxLength={55}
        value={form.fullName}
        aria-invalid={Boolean(errors.fullName) || undefined}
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

    <Styled.FormLabel htmlFor="birthDate">Data de nascimento</Styled.FormLabel>
    <Styled.DivInput $hasError={Boolean(errors.birthDate)}>
      <Styled.FormInput
        id="birthDate"
        name="birthDate"
        type="date"
        autoComplete="bday"
        max={todayISODate()}
        value={form.birthDate}
        aria-invalid={Boolean(errors.birthDate) || undefined}
        aria-describedby={errors.birthDate ? 'birthDate-error' : undefined}
        onChange={onChange}
      />
    </Styled.DivInput>
    <Styled.ErrorMessage
      id="birthDate-error"
      role={errors.birthDate ? 'alert' : undefined}
    >
      {errors.birthDate}
    </Styled.ErrorMessage>

    <Styled.FormLabel htmlFor="gender">Gênero</Styled.FormLabel>
    <Styled.DivInput>
      <Styled.FormSelect
        id="gender"
        name="gender"
        value={form.gender}
        onChange={onChange}
      >
        <option value="">Prefiro não informar</option>
        <option value="MALE">Masculino</option>
        <option value="FEMALE">Feminino</option>
        <option value="OTHER">Outro</option>
      </Styled.FormSelect>
    </Styled.DivInput>
    <Styled.ErrorMessage>{errors.gender}</Styled.ErrorMessage>

    {isOtherGender(form.gender) && (
      <>
        <Styled.FormLabel htmlFor="genderDescription">
          Como você se identifica?
        </Styled.FormLabel>
        <Styled.DivInput $hasError={Boolean(errors.genderDescription)}>
          <Styled.FormInput
            id="genderDescription"
            name="genderDescription"
            type="text"
            maxLength={GENDER_DESCRIPTION_MAX_LENGTH}
            placeholder="Escreva em poucas palavras"
            value={form.genderDescription}
            aria-invalid={Boolean(errors.genderDescription) || undefined}
            aria-describedby={
              errors.genderDescription ? 'genderDescription-error' : undefined
            }
            onChange={onChange}
          />
        </Styled.DivInput>
        <Styled.ErrorMessage
          id="genderDescription-error"
          role={errors.genderDescription ? 'alert' : undefined}
        >
          {errors.genderDescription}
        </Styled.ErrorMessage>
      </>
    )}

    <Styled.PrimaryButton
      type="submit"
      disabled={saving}
      aria-busy={saving || undefined}
    >
      {saving ? 'Salvando...' : 'Salvar alterações'}
    </Styled.PrimaryButton>
  </Styled.Form>
);
