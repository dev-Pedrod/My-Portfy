import { describe, expect, it } from 'vitest';

import accountFormStyles from './form-styles.ts?raw';

function primaryButtonBlock(source: string): string {
  const match = source.match(
    /export const PrimaryButton = styled\.button`([\s\S]*?)`;/,
  );
  return match?.[1] ?? '';
}

describe('form-styles da conta (#1105)', () => {
  it('o botão primário ocupa a largura cheia sempre, sem depender do rótulo', () => {
    const block = primaryButtonBlock(accountFormStyles);
    expect(block).toContain('width: 100%');
  });

  it('o botão primário não usa justify-self: start (a largura seguia o rótulo e encolhia no envio)', () => {
    const block = primaryButtonBlock(accountFormStyles);
    expect(block).not.toContain('justify-self');
  });

  it('a largura do botão primário não é condicional ao viewport (nada de width só até 480px)', () => {
    const block = primaryButtonBlock(accountFormStyles);
    expect(block).not.toContain('@media');
  });
});
