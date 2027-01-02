import { useEffect, useState } from 'react';

import { validateUsername } from '../../../shared/lib/validation';
import { checkUsernameAvailability } from '../api/auth';

export type UsernameAvailabilityState =
  'idle' | 'checking' | 'available' | 'taken' | 'unknown';

const DEBOUNCE_MS = 400;

/**
 * Disponibilidade do username durante a digitação (#588): só
 * consulta com o formato válido localmente (a regra de formato é do
 * front; o endpoint responde `false` para inválido sem detalhar).
 * Falha de rede vira `unknown` e NÃO trava o cadastro — a
 * conferência que vale é a do envio.
 */
export function useUsernameAvailability(
  username: string,
): UsernameAvailabilityState {
  const [state, setState] = useState<UsernameAvailabilityState>('idle');

  useEffect(() => {
    const value = username.trim();
    if (!value || validateUsername(value) !== null) {
      setState('idle');
      return;
    }
    setState('checking');
    let cancelled = false;
    const timer = setTimeout(() => {
      checkUsernameAvailability(value)
        .then((result) => {
          if (!cancelled) {
            setState(result.available ? 'available' : 'taken');
          }
        })
        .catch(() => {
          if (!cancelled) {
            setState('unknown');
          }
        });
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [username]);

  return state;
}
