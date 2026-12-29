import { describe, expect, it } from 'vitest';

import accountFormStyles from '../account/form-styles.ts?raw';
import emailChangeStyles from './styles.ts?raw';

function styledBlock(source: string, name: string): string {
  const match = source.match(
    new RegExp(`export const ${name} = styled\\([^)]*\\)` + '`([\\s\\S]*?)`;'),
  );
  return match?.[1] ?? '';
}

describe('EmailChange styles (#1071)', () => {
  it('o cartão da seção tem respiro acima do cabeçalho fixo ao rolar até ele', () => {
    const block = styledBlock(emailChangeStyles, 'SectionCard');
    expect(block).toContain('scroll-margin-top: 8rem');
  });

  it('o botão Voltar tem respiro acima, sem encostar no Enviar', () => {
    const block = styledBlock(emailChangeStyles, 'BackButton');
    expect(block).toContain('margin-top: 1.2rem');
  });

  it('o respiro não vaza para os formulários irmãos: o Form compartilhado segue sem gap', () => {
    const formBlock = accountFormStyles.match(
      /export const Form = styled\.form`([\s\S]*?)`;/,
    );
    expect(formBlock?.[1] ?? '').not.toContain('gap');
    expect(accountFormStyles).not.toContain('margin-top: 1.2rem');
  });
});
