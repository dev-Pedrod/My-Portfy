import { REACTION_OPTIONS, type ReactionType } from '../../types';

/**
 * Emojis das reações (#372): exceção aprovada à regra de ícones —
 * emoji só aparece aqui, no componente de reação (bandeja e contador
 * de posts e comentários). Todo o resto do produto usa react-icons.
 */
const EMOJIS: Record<ReactionType, string> = {
  LIKE: '❤️',
  LIGHTNING: '⚡',
  CLAP: '👏',
  IDEA: '💡',
  FUNNY: '😂',
};

export const reactionEmoji = (type: ReactionType): string => EMOJIS[type];

export const ReactionIcon = ({
  type,
  size = 16,
}: {
  type: ReactionType;
  size?: number;
}) => {
  const label =
    REACTION_OPTIONS.find((option) => option.type === type)?.label ?? type;
  return (
    <span
      role="img"
      aria-label={label}
      style={{ fontSize: size, lineHeight: 1, display: 'inline-block' }}
    >
      {EMOJIS[type]}
    </span>
  );
};

/**
 * Emojis dos tipos presentes empilhados: da esquerda para a direita,
 * cada um sobre o anterior (z-index crescente), sem círculo branco
 * tampando os de trás; o total vai ao lado no chamador.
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
      style={{ display: 'inline-flex', verticalAlign: 'middle' }}
    >
      {present.map((option, index) => (
        <span
          key={option.type}
          style={{
            marginLeft: index === 0 ? 0 : -size * 0.35,
            zIndex: index + 1,
            position: 'relative',
          }}
        >
          <ReactionIcon type={option.type} size={size} />
        </span>
      ))}
    </span>
  );
};
