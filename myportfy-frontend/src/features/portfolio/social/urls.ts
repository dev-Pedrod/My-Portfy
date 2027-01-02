const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Normaliza o que o dono digitou para o href salvo: e-mail vira
 * mailto:, WhatsApp vira wa.me, telefone vira tel: e domínio sem
 * esquema ganha https://. Inválido retorna null.
 */
export function normalizeSocialUrl(
  icon: string | null | undefined,
  raw: string | null | undefined,
): string | null {
  const value = (raw ?? '').trim();
  if (!value) return null;
  if (icon === 'email') {
    const email = value.replace(/^mailto:/i, '');
    return EMAIL.test(email) ? `mailto:${email}` : null;
  }
  if (icon === 'whatsapp') {
    if (/^https?:\/\//i.test(value)) {
      try {
        const url = new URL(value);
        const host = url.hostname.toLowerCase();
        // Allowlist exata: endsWith aceitaria evilwa.me/evilwhatsapp.com.
        return host === 'wa.me' ||
          host === 'whatsapp.com' ||
          host.endsWith('.whatsapp.com')
          ? value
          : null;
      } catch {
        return null;
      }
    }
    const digits = value.replace(/\D/g, '');
    return digits.length >= 10 ? `https://wa.me/${digits}` : null;
  }
  if (icon === 'phone') {
    const digits = value.replace(/[^\d+]/g, '');
    return digits.replace(/\D/g, '').length >= 8 ? `tel:${digits}` : null;
  }
  if (EMAIL.test(value)) return `mailto:${value}`;
  const candidate = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(candidate);
    return url.hostname.includes('.') ? candidate : null;
  } catch {
    return null;
  }
}

export const isValidSocialUrl = (
  icon: string | null | undefined,
  raw: string | null | undefined,
): boolean => normalizeSocialUrl(icon, raw) !== null;
