import { useState } from 'react';
import { FaChevronLeft, FaChevronRight } from 'react-icons/fa';

import {
  BEARD_OPTIONS,
  BODY_COLORS,
  BODY_OPTIONS,
  EYE_OPTIONS,
  HAIR_COLORS,
  HAIR_OPTIONS,
  MOUTH_OPTIONS,
  SKIN_COLORS,
  builderAvatarSrc,
  type BuilderConfig,
  type BuilderOption,
} from '../../lib/avatarBuilder';
import * as Styled from './styles';

type AvatarBuilderProps = {
  /** Combinação de partida: a atual, se já houver um montado. */
  initial: BuilderConfig;
  /** Confirma o avatar montado como a escolha da biblioteca. */
  onUse: (config: BuilderConfig) => void;
  /** Volta para a galeria sem mudar a escolha. */
  onBack: () => void;
};

function cycleValue(
  options: readonly BuilderOption[],
  current: string,
  step: 1 | -1,
): string {
  const index = options.findIndex((option) => option.value === current);
  const next = (index + step + options.length) % options.length;
  return options[next].value;
}

function optionLabel(
  options: readonly BuilderOption[],
  current: string,
): string {
  return options.find((option) => option.value === current)?.label ?? '';
}

type CycleRowProps = {
  label: string;
  options: readonly BuilderOption[];
  value: string;
  onChange: (value: string) => void;
};

const CycleRow = ({ label, options, value, onChange }: CycleRowProps) => (
  <Styled.BuilderRow>
    <Styled.RowLabel>{label}</Styled.RowLabel>
    <Styled.CycleControl>
      <Styled.CycleButton
        type="button"
        aria-label={`${label}: anterior`}
        onClick={() => onChange(cycleValue(options, value, -1))}
      >
        <FaChevronLeft aria-hidden="true" />
      </Styled.CycleButton>
      <Styled.CycleValue aria-live="polite">
        {optionLabel(options, value)}
      </Styled.CycleValue>
      <Styled.CycleButton
        type="button"
        aria-label={`${label}: próximo`}
        onClick={() => onChange(cycleValue(options, value, 1))}
      >
        <FaChevronRight aria-hidden="true" />
      </Styled.CycleButton>
    </Styled.CycleControl>
  </Styled.BuilderRow>
);

type ColorRowProps = {
  label: string;
  colors: readonly string[];
  value: string;
  onChange: (value: string) => void;
};

const ColorRow = ({ label, colors, value, onChange }: ColorRowProps) => (
  <Styled.BuilderRow>
    <Styled.RowLabel>{label}</Styled.RowLabel>
    <Styled.DotsRow role="radiogroup" aria-label={label}>
      {colors.map((color, index) => (
        <Styled.ColorDot
          key={color}
          type="button"
          role="radio"
          aria-checked={value === color}
          aria-label={`${label}: cor ${index + 1}`}
          $color={color}
          $selected={value === color}
          onClick={() => onChange(color)}
        />
      ))}
    </Styled.DotsRow>
  </Styled.BuilderRow>
);

/**
 * Modo montador da biblioteca: prévia grande no topo e uma linha
 * por peça (setas trocam a peça, bolinhas trocam a cor), com a
 * prévia recompondo localmente a cada toque. "Usar este avatar"
 * devolve a combinação como a escolha; "Voltar" retorna à galeria
 * sem mexer na escolha atual.
 */
export const AvatarBuilder = ({
  initial,
  onUse,
  onBack,
}: AvatarBuilderProps) => {
  const [draft, setDraft] = useState<BuilderConfig>(initial);
  const set = (patch: Partial<BuilderConfig>) =>
    setDraft((current) => ({ ...current, ...patch }));

  return (
    <Styled.Builder>
      <Styled.BackLink type="button" onClick={onBack}>
        <FaChevronLeft aria-hidden="true" />
        Voltar
      </Styled.BackLink>
      <Styled.BuilderPreviewWrap>
        <Styled.BuilderPreview
          src={builderAvatarSrc(draft)}
          alt="Prévia do avatar montado"
        />
      </Styled.BuilderPreviewWrap>
      <div>
        <ColorRow
          label="Pele"
          colors={SKIN_COLORS}
          value={draft.skinColor}
          onChange={(skinColor) => set({ skinColor })}
        />
        <CycleRow
          label="Cabelo"
          options={HAIR_OPTIONS}
          value={draft.hair}
          onChange={(hair) => set({ hair })}
        />
        <ColorRow
          label="Cor do cabelo"
          colors={HAIR_COLORS}
          value={draft.hairColor}
          onChange={(hairColor) => set({ hairColor })}
        />
        <CycleRow
          label="Olhos"
          options={EYE_OPTIONS}
          value={draft.eyes}
          onChange={(eyes) => set({ eyes })}
        />
        <CycleRow
          label="Boca"
          options={MOUTH_OPTIONS}
          value={draft.mouth}
          onChange={(mouth) => set({ mouth })}
        />
        <CycleRow
          label="Barba"
          options={BEARD_OPTIONS}
          value={draft.facialHair}
          onChange={(facialHair) => set({ facialHair })}
        />
        <CycleRow
          label="Roupa"
          options={BODY_OPTIONS}
          value={draft.body}
          onChange={(body) => set({ body })}
        />
        <ColorRow
          label="Cor da roupa"
          colors={BODY_COLORS}
          value={draft.bodyColor}
          onChange={(bodyColor) => set({ bodyColor })}
        />
      </div>
      <Styled.UseButton type="button" onClick={() => onUse(draft)}>
        Usar este avatar
      </Styled.UseButton>
    </Styled.Builder>
  );
};
