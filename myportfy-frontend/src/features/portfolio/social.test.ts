import { describe, expect, it } from 'vitest';

import { SOCIAL_NETWORKS, normalizeSocialUrl } from './social';

describe('social links', () => {
  it('catálogo cobre o máximo de redes', () => {
    expect(SOCIAL_NETWORKS.length).toBeGreaterThanOrEqual(35);
    const ids = SOCIAL_NETWORKS.map((network) => network.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(
      expect.arrayContaining([
        'github',
        'linkedin',
        'instagram',
        'x',
        'whatsapp',
        'discord',
        'behance',
        'mastodon',
        'bluesky',
        'email',
        'website',
        'link',
      ]),
    );
  });

  it('normaliza e-mail, WhatsApp, telefone e domínio sem esquema', () => {
    expect(normalizeSocialUrl('email', 'maria@exemplo.com')).toBe(
      'mailto:maria@exemplo.com',
    );
    expect(normalizeSocialUrl('whatsapp', '+55 (11) 99999-9999')).toBe(
      'https://wa.me/5511999999999',
    );
    expect(normalizeSocialUrl('phone', '+55 11 99999-9999')).toBe(
      'tel:+5511999999999',
    );
    expect(normalizeSocialUrl('github', 'github.com/maria')).toBe(
      'https://github.com/maria',
    );
  });

  it('rejeita link inválido ou perigoso', () => {
    expect(normalizeSocialUrl('github', 'javascript:alert(1)')).toBeNull();
    expect(normalizeSocialUrl('email', 'não é email')).toBeNull();
    expect(normalizeSocialUrl('whatsapp', '123')).toBeNull();
    expect(
      normalizeSocialUrl('whatsapp', 'https://evilwa.me/5511999999999'),
    ).toBeNull();
    expect(
      normalizeSocialUrl('whatsapp', 'https://evilwhatsapp.com/5511999999999'),
    ).toBeNull();
    expect(
      normalizeSocialUrl(
        'whatsapp',
        'https://api.whatsapp.com/send?phone=5511999999999',
      ),
    ).not.toBeNull();
    expect(normalizeSocialUrl('link', '')).toBeNull();
  });
});
