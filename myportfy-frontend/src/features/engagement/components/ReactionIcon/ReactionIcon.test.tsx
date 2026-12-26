import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { REACTION_OPTIONS } from '../../types';
import { ReactionIcon, ReactionTypeIcons, reactionEmoji } from './index';

describe('ReactionIcon (#372)', () => {
  it('renderiza emoji para cada tipo, incluindo Engraçado', () => {
    for (const option of REACTION_OPTIONS) {
      const { container } = render(<ReactionIcon type={option.type} />);
      expect(container.textContent).toBe(reactionEmoji(option.type));
      expect(container.querySelector('svg')).toBeNull();
    }
    expect(REACTION_OPTIONS.map((o) => o.label)).toEqual([
      'Curtir',
      'Impulsionar',
      'Aplaudir',
      'Ideia',
      'Engraçado',
    ]);
    expect(reactionEmoji('FUNNY')).toBe('😂');
  });

  it('contador empilha os tipos com z-index crescente da esquerda para a direita', () => {
    const { container } = render(
      <ReactionTypeIcons types={['LIKE', 'FUNNY']} />,
    );
    const stacked = container.querySelectorAll('span[style]');
    const wrappers = [...container.querySelectorAll('span')].filter(
      (el) => el.style.zIndex !== '',
    );
    expect(wrappers).toHaveLength(2);
    expect(Number(wrappers[0].style.zIndex)).toBeLessThan(
      Number(wrappers[1].style.zIndex),
    );
    void stacked;
  });
});
