import { classicReactionLabel, type ReactionSummaryGroup } from '../../types';

/**
 * Emojis das reações (#372): exceção aprovada à regra de ícones —
 * emoji só aparece aqui, no componente de reação (bandeja, botão e
 * contador de posts e comentários). Todo o resto do produto usa
 * react-icons. Desde a #854 a reação é o próprio emoji (dado que vem
 * do servidor ou do picker); os 5 clássicos vivem como constante de
 * apresentação em `types.ts`, montados por codepoint.
 */

/** Glifo de um emoji de reação, no formato visual de sempre. */
export const ReactionGlyph = ({
  emoji,
  size = 16,
  label,
}: {
  emoji: string;
  size?: number;
  label?: string;
}) => (
  <span
    role="img"
    aria-label={label ?? classicReactionLabel(emoji) ?? emoji}
    style={{ fontSize: size, lineHeight: 1, display: 'inline-block' }}
  >
    {emoji}
  </span>
);

/** Quantos grupos a pilha do post exibe; a diversidade toda mora no "quem reagiu". */
export const SUMMARY_STACK_SIZE = 3;

/**
 * Emojis dos grupos mais reagidos empilhados: da esquerda para a
 * direita, cada um sobre o anterior (z-index crescente), sem
 * círculo branco tampando os de trás; o total vai ao lado no
 * chamador. Só os `SUMMARY_STACK_SIZE` primeiros grupos (o resumo
 * já vem ordenado por contagem desc do servidor).
 */
export const ReactionSummaryIcons = ({
  groups,
  size = 14,
}: {
  groups?: ReactionSummaryGroup[];
  size?: number;
}) => {
  const top = (groups ?? []).slice(0, SUMMARY_STACK_SIZE);
  if (top.length === 0) return null;
  return (
    <span
      role="img"
      aria-label={`Reações: ${top
        .map(
          (group) =>
            `${classicReactionLabel(group.emoji) ?? group.emoji} ${group.count}`,
        )
        .join(', ')}`}
      style={{ display: 'inline-flex', verticalAlign: 'middle' }}
    >
      {top.map((group, index) => (
        <span
          key={group.emoji}
          style={{
            marginLeft: index === 0 ? 0 : -size * 0.35,
            zIndex: index + 1,
            position: 'relative',
          }}
        >
          <ReactionGlyph emoji={group.emoji} size={size} />
        </span>
      ))}
    </span>
  );
};
