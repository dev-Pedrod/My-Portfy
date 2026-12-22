import {
  FaAlignCenter,
  FaAlignJustify,
  FaAlignLeft,
  FaAlignRight,
} from 'react-icons/fa';

import type { PortfolioSection, SectionType } from '../../types';
import * as Styled from './styles';

export const SECTION_LABELS: Record<SectionType, string> = {
  HERO: 'Início',
  ABOUT: 'Sobre',
  PROJECTS: 'Projetos',
  SKILLS: 'Habilidades',
  EXPERIENCE: 'Experiência',
  CONTACT: 'Contato',
  POSTS: 'Publicações',
  CUSTOM: 'Nova seção',
};

type AlignmentToolbarProps = {
  section: PortfolioSection;
  index: number;
  patchSection: (index: number, patch: Partial<PortfolioSection>) => void;
};

/** Barra de alinhamento e largura de título/texto de uma seção. */
export const AlignmentToolbar = ({
  section,
  index,
  patchSection,
}: AlignmentToolbarProps) => {
  const options = [
    ['left', 'À esquerda', FaAlignLeft],
    ['center', 'Centralizado', FaAlignCenter],
    ['right', 'À direita', FaAlignRight],
    ['justify', 'Justificado', FaAlignJustify],
  ] as const;
  const row = (field: 'titleAlignment' | 'textAlignment', label: string) => (
    <>
      <span>{label}</span>
      <button
        type="button"
        aria-label={`Alinhar ${label.toLowerCase()} da seção ${SECTION_LABELS[section.type]}: padrão`}
        aria-pressed={!section[field]}
        onClick={() => patchSection(index, { [field]: null })}
      >
        Padrão
      </button>
      {options.map(([value, optionLabel, Icon]) => (
        <button
          key={value}
          type="button"
          aria-label={`Alinhar ${label.toLowerCase()} da seção ${SECTION_LABELS[section.type]}: ${optionLabel.toLowerCase()}`}
          aria-pressed={section[field] === value}
          title={optionLabel}
          onClick={() => patchSection(index, { [field]: value })}
        >
          <Icon aria-hidden="true" />
          <span>{optionLabel}</span>
        </button>
      ))}
    </>
  );
  const widthRow = (
    field: 'titleWidthPercent' | 'textWidthPercent',
    label: string,
  ) => (
    <span className="pf-width-row">
      <span>Largura {label.toLowerCase()}</span>
      <input
        type="range"
        min={40}
        max={100}
        step={1}
        aria-label={`Largura ${label.toLowerCase()} da seção ${SECTION_LABELS[section.type]} em porcentagem`}
        value={section[field] ?? 100}
        onChange={(event) =>
          patchSection(index, { [field]: Number(event.target.value) })
        }
      />
      <output>{section[field] ? `${section[field]}%` : 'Padrão'}</output>
      <button
        type="button"
        aria-label={`Largura ${label.toLowerCase()} da seção ${SECTION_LABELS[section.type]}: padrão`}
        aria-pressed={!section[field]}
        onClick={() => patchSection(index, { [field]: null })}
      >
        Padrão
      </button>
    </span>
  );
  return (
    <Styled.AlignmentBar
      role="group"
      aria-label={`Alinhamento da seção ${SECTION_LABELS[section.type]}`}
    >
      {row('titleAlignment', 'Título')}
      {widthRow('titleWidthPercent', 'Título')}
      {row('textAlignment', 'Texto')}
      {widthRow('textWidthPercent', 'Texto')}
    </Styled.AlignmentBar>
  );
};
