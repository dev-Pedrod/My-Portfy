import { useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react';

import * as Styled from './styles';
import * as Wizard from './wizard-styles';

const MONTHS = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

type Part = 'day' | 'month' | 'year';
type Parts = Record<Part, string>;

const MAX_LENGTH: Record<Part, number> = { day: 2, month: 2, year: 4 };

function splitIso(value: string): Parts {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return { day: '', month: '', year: '' };
  return { day: match[3], month: match[2], year: match[1] };
}

type BirthDateFieldsProps = {
  /** Data composta em ISO (yyyy-mm-dd) ou '' quando incompleta/vazia. */
  value: string;
  error?: string | null;
  /** partial = algum campo preenchido sem completar a data. */
  onCompose: (isoDate: string, partial: boolean) => void;
};

/**
 * Nascimento segmentado DD / MM / AAAA (#586): avanço automático de
 * foco, volta com backspace no campo vazio e a data por extenso ao
 * completar. Continua opcional — os três campos vazios valem
 * "não informado"; incompleto compõe '' e a etapa cobra completar
 * ou limpar.
 */
export const BirthDateFields = ({
  value,
  error,
  onCompose,
}: BirthDateFieldsProps) => {
  const [parts, setParts] = useState<Parts>(() => splitIso(value));
  const refs = {
    day: useRef<HTMLInputElement>(null),
    month: useRef<HTMLInputElement>(null),
    year: useRef<HTMLInputElement>(null),
  };
  const NEXT: Partial<Record<Part, Part>> = { day: 'month', month: 'year' };
  const PREVIOUS: Partial<Record<Part, Part>> = {
    month: 'day',
    year: 'month',
  };

  const update = (part: Part) => (event: ChangeEvent<HTMLInputElement>) => {
    const digits = event.target.value
      .replace(/\D/g, '')
      .slice(0, MAX_LENGTH[part]);
    const next = { ...parts, [part]: digits };
    setParts(next);
    if (digits.length === MAX_LENGTH[part] && NEXT[part]) {
      refs[NEXT[part] as Part].current?.focus();
    }
    const complete =
      next.day.length === 2 &&
      next.month.length === 2 &&
      next.year.length === 4;
    const partial =
      !complete && (next.day !== '' || next.month !== '' || next.year !== '');
    onCompose(
      complete ? `${next.year}-${next.month}-${next.day}` : '',
      partial,
    );
  };

  const backToPrevious =
    (part: Part) => (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'Backspace' && parts[part] === '' && PREVIOUS[part]) {
        refs[PREVIOUS[part] as Part].current?.focus();
      }
    };

  const complete = value !== '';
  const monthName = MONTHS[Number(parts.month) - 1];

  return (
    <>
      <Styled.FormLabel id="birthDate-label">
        Data de nascimento (opcional)
      </Styled.FormLabel>
      <Wizard.BirthRow role="group" aria-labelledby="birthDate-label">
        <Wizard.BirthInput
          ref={refs.day}
          aria-label="Dia"
          name="birthDay"
          inputMode="numeric"
          autoComplete="bday-day"
          placeholder="DD"
          value={parts.day}
          onChange={update('day')}
        />
        <span aria-hidden="true">/</span>
        <Wizard.BirthInput
          ref={refs.month}
          aria-label="Mês"
          name="birthMonth"
          inputMode="numeric"
          autoComplete="bday-month"
          placeholder="MM"
          value={parts.month}
          onChange={update('month')}
          onKeyDown={backToPrevious('month')}
        />
        <span aria-hidden="true">/</span>
        <Wizard.BirthInput
          ref={refs.year}
          $wide
          aria-label="Ano"
          name="birthYear"
          inputMode="numeric"
          autoComplete="bday-year"
          placeholder="AAAA"
          value={parts.year}
          onChange={update('year')}
          onKeyDown={backToPrevious('year')}
        />
      </Wizard.BirthRow>
      <Wizard.BirthPreview aria-live="polite">
        {complete && monthName
          ? `${Number(parts.day)} de ${monthName} de ${parts.year} — anotado!`
          : ''}
      </Wizard.BirthPreview>
      <Styled.ErrorMessage
        id="birthDate-error"
        role={error ? 'alert' : undefined}
      >
        {error}
      </Styled.ErrorMessage>
    </>
  );
};
