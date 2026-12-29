import type { ChangeEvent, ComponentType } from 'react';
import { FaMars, FaUser, FaVenus } from 'react-icons/fa';

import type { UserError } from '../../../../shared/types/user';
import { SocialLoginButtons } from '../SocialLoginButtons';
import { BirthDateFields } from './BirthDateFields';
import type { GenderOption, SignupForm } from './signup-form';
import * as Styled from './styles';
import * as Wizard from './wizard-styles';

// Ícone em cima e rótulo embaixo, em peso normal (#1051).
const GENDERS: {
  value: GenderOption;
  label: string;
  Icon: ComponentType<{ size?: number | string }>;
}[] = [
  { value: 'MALE', label: 'Masculino', Icon: FaMars },
  { value: 'FEMALE', label: 'Feminino', Icon: FaVenus },
  { value: 'OTHER', label: 'Outro', Icon: FaUser },
];

type StepAboutProps = {
  data: SignupForm;
  errors: UserError;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onSelectGender: (gender: GenderOption) => void;
  onComposeBirthDate: (isoDate: string, partial: boolean) => void;
};

/**
 * Etapa 1 — Sobre você (#586): sociais no topo como atalho, nome,
 * gênero em chips de uma linha (Outro expande o texto livre da
 * #589) e nascimento segmentado.
 */
export const StepAbout = ({
  data,
  errors,
  onChange,
  onSelectGender,
  onComposeBirthDate,
}: StepAboutProps) => (
  <Wizard.StepSlide>
    <SocialLoginButtons dividerText="ou preencha abaixo" />
    <Styled.FormSubtitle>
      Crie sua conta em três etapinhas — ou entre direto com uma conta que você
      já tem.
    </Styled.FormSubtitle>

    <Styled.FormLabel htmlFor="fullName">Nome completo*</Styled.FormLabel>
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

    <Styled.FormLabel id="gender-label">Gênero</Styled.FormLabel>
    <Wizard.GenderChips role="radiogroup" aria-labelledby="gender-label">
      {GENDERS.map(({ value, label, Icon }) => (
        <Wizard.GenderChip
          key={value}
          type="button"
          role="radio"
          aria-checked={data.gender === value}
          $selected={data.gender === value}
          onClick={() => onSelectGender(value)}
        >
          <Icon size={20} aria-hidden="true" />
          {label}
        </Wizard.GenderChip>
      ))}
    </Wizard.GenderChips>
    <Styled.ErrorMessage>{errors.gender}</Styled.ErrorMessage>

    <Wizard.Expandable $open={data.gender === 'OTHER'}>
      <div>
        <Styled.FormLabel htmlFor="genderDescription">
          Como você se identifica?
        </Styled.FormLabel>
        <Styled.DivInput $hasError={errors.genderDescription != null}>
          <Styled.GenderIcon aria-hidden="true" />
          <Styled.FormInput
            id="genderDescription"
            type="text"
            name="genderDescription"
            maxLength={60}
            placeholder="Escreva em poucas palavras"
            value={data.genderDescription}
            aria-invalid={errors.genderDescription != null || undefined}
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
      </div>
    </Wizard.Expandable>

    <BirthDateFields
      value={data.birthDate}
      error={errors.birthDate}
      onCompose={onComposeBirthDate}
    />
  </Wizard.StepSlide>
);
