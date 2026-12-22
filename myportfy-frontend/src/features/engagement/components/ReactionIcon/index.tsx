import { FaBolt, FaHeart, FaLightbulb } from 'react-icons/fa';
import { FaHandsClapping } from 'react-icons/fa6';

import { REACTION_OPTIONS, type ReactionType } from '../../types';

const ICONS: Record<ReactionType, { Icon: typeof FaBolt; color: string }> = {
  // Impulsionar é raio amarelo; cada reação tem cor própria de
  // leitura rápida, sem emoji.
  LIGHTNING: { Icon: FaBolt, color: '#EAB308' },
  LIKE: { Icon: FaHeart, color: '#DC143C' },
  CLAP: { Icon: FaHandsClapping, color: '#0E7A4F' },
  IDEA: { Icon: FaLightbulb, color: '#2563EB' },
};

export const ReactionIcon = ({
  type,
  size = 16,
}: {
  type: ReactionType;
  size?: number;
}) => {
  const { Icon, color } = ICONS[type];
  return <Icon aria-hidden="true" size={size} color={color} />;
};

/**
 * Ícones dos tipos de reação presentes, estilo LinkedIn: um por tipo
 * ao lado do contador total. O rótulo acessível nomeia os tipos.
 */
export const ReactionTypeIcons = ({
  types,
  size = 14,
}: {
  types?: ReactionType[];
  size?: number;
}) => {
  const present = REACTION_OPTIONS.filter((option) =>
    types?.includes(option.type),
  );
  if (present.length === 0) return null;
  return (
    <span
      role="img"
      aria-label={`Reações: ${present.map((option) => option.label).join(', ')}`}
      style={{ display: 'inline-flex', gap: '0.2rem', verticalAlign: 'middle' }}
    >
      {present.map((option) => (
        <ReactionIcon key={option.type} type={option.type} size={size} />
      ))}
    </span>
  );
};
