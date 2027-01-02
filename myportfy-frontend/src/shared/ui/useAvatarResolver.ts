import { useCallback } from 'react';

import { resolveAvatarUrl, type AvatarUser } from '../lib/avatar';
import { useThemeMode } from './styles/theme-mode';

/**
 * Devolve o resolvedor de avatar já ciente do tema resolvido (#873):
 * no escuro, o avatar padrão (sem foto) usa a variante `*-dark.svg`;
 * a foto real é a mesma nos dois temas. Quem já está num componente
 * chama o hook uma vez e usa a função devolvida como usava
 * `resolveAvatarUrl` — inclusive dentro de listas e `.map()`.
 */
export function useAvatarResolver(): (user?: AvatarUser | null) => string {
  const { resolved } = useThemeMode();
  const dark = resolved === 'dark';
  return useCallback((user) => resolveAvatarUrl(user, dark), [dark]);
}
