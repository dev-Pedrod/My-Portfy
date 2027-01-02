import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { CLASSIC_REACTIONS } from '../../types';
import { ReactionGlyph, ReactionSummaryIcons } from './index';

describe('ReactionIcon (#372, #854)', () => {
  it('renderiza emoji para cada clássico, incluindo Engraçado', () => {
    for (const option of CLASSIC_REACTIONS) {
      const { container } = render(<ReactionGlyph emoji={option.emoji} />);
      expect(container.textContent).toBe(option.emoji);
      expect(container.querySelector('svg')).toBeNull();
    }
    expect(CLASSIC_REACTIONS.map((o) => o.label)).toEqual([
      'Curtir',
      'Impulsionar',
      'Aplaudir',
      'Ideia',
      'Engraçado',
    ]);
    expect(CLASSIC_REACTIONS[4].emoji).toBe('😂');
  });

  it('glifo de emoji fora dos clássicos usa o próprio emoji de nome', () => {
    const { container } = render(<ReactionGlyph emoji="🔥" />);
    expect(container.textContent).toBe('🔥');
    expect(container.querySelector('[aria-label="🔥"]')).not.toBeNull();
  });

  it('pilha do resumo empilha os 3 grupos mais reagidos com z-index crescente', () => {
    const { container } = render(
      <ReactionSummaryIcons
        groups={[
          { emoji: '🔥', count: 9 },
          { emoji: '❤️', count: 5 },
          { emoji: '😂', count: 3 },
          { emoji: '👏', count: 1 },
        ]}
      />,
    );
    const wrappers = [...container.querySelectorAll('span')].filter(
      (el) => el.style.zIndex !== '',
    );
    // O 4º grupo fica fora da pilha: a diversidade toda mora no
    // "quem reagiu".
    expect(wrappers).toHaveLength(3);
    expect(container.textContent).not.toContain('👏');
    expect(Number(wrappers[0].style.zIndex)).toBeLessThan(
      Number(wrappers[1].style.zIndex),
    );
    expect(Number(wrappers[1].style.zIndex)).toBeLessThan(
      Number(wrappers[2].style.zIndex),
    );
  });
});
