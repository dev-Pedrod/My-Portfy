import { describe, expect, it } from 'vitest';

import { isEmailLinkPath } from './email-link';

describe('isEmailLinkPath (#1082)', () => {
  it('reconhece os destinos de link de e-mail com token', () => {
    expect(isEmailLinkPath('/confirmar-email/abc-123')).toBe(true);
    expect(isEmailLinkPath('/confirmar-troca-email/abc-123')).toBe(true);
    expect(isEmailLinkPath('/confirmar-novo-email/abc-123')).toBe(true);
    expect(isEmailLinkPath('/reativar-conta/confirmar')).toBe(true);
  });

  it('não confunde com as demais rotas públicas e autenticadas', () => {
    expect(isEmailLinkPath('/reativar-conta')).toBe(false);
    expect(isEmailLinkPath('/reset-password/abc-123')).toBe(false);
    expect(isEmailLinkPath('/signin')).toBe(false);
    expect(isEmailLinkPath('/feed')).toBe(false);
    expect(isEmailLinkPath('/p/joao')).toBe(false);
    expect(isEmailLinkPath('/')).toBe(false);
  });
});
