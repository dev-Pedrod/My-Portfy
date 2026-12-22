import type { ChangeEvent } from 'react';

import type { UserError } from '../../../../shared/types/user';
import { todayISODate } from '../../../../shared/lib/validation';
import type { SignupForm } from './signup-form';
import * as Styled from './styles';

type PersonalFieldsProps = {
  data: SignupForm;
  errors: UserError;
  onChange: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => void;
};

/** Campos pessoais do cadastro: nascimento e gênero. */
export const PersonalFields = ({
  data,
  errors,
  onChange,
}: PersonalFieldsProps) => (
  <>
    <Styled.FormLabel htmlFor="birthDate">Data de nascimento</Styled.FormLabel>
    <Styled.DivInput $hasError={errors.birthDate != null}>
      <Styled.CalendarIcon aria-hidden="true" />
      <Styled.FormInput
        id="birthDate"
        type="date"
        name="birthDate"
        autoComplete="bday"
        max={todayISODate()}
        value={data.birthDate}
        aria-invalid={errors.birthDate != null || undefined}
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
    <Styled.DivInput $hasError={errors.gender != null}>
      <Styled.GenderIcon aria-hidden="true" />
      <Styled.FormSelect
        id="gender"
        name="gender"
        value={data.gender}
        aria-invalid={errors.gender != null || undefined}
        onChange={onChange}
      >
        <Styled.FormOption value="" disabled>
          Escolha uma opção
        </Styled.FormOption>
        <Styled.FormOption value="MALE">Masculino</Styled.FormOption>
        <Styled.FormOption value="FEMALE">Feminino</Styled.FormOption>
        <Styled.FormOption value="OTHER">Outro</Styled.FormOption>
      </Styled.FormSelect>
    </Styled.DivInput>
    <Styled.ErrorMessage>{errors.gender}</Styled.ErrorMessage>
  </>
);
