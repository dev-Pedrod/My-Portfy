import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from 'react';

import { useThemeMode } from '../../../../shared/ui/styles/theme-mode';
import * as Styled from './styles';

/** Controle que o formulário tem sobre o widget: pedir um token novo. */
export type TurnstileHandle = {
  reset: () => void;
};

type TurnstileRenderOptions = {
  sitekey: string;
  theme: 'light' | 'dark';
  callback: (token: string) => void;
  'expired-callback': () => void;
  'error-callback': () => void;
};

type TurnstileApi = {
  render: (container: HTMLElement, options: TurnstileRenderOptions) => string;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_SRC =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

let scriptPromise: Promise<void> | null = null;

/**
 * Site key do ambiente (env pública, par da secret do back). Sem
 * ela, o desafio está desligado aqui — o back sem a secret também
 * não exige — e os formulários seguem sem widget.
 */
export function turnstileSiteKey(): string | undefined {
  const key = import.meta.env.VITE_TURNSTILE_SITE_KEY;
  return key && key.trim() ? key.trim() : undefined;
}

export function turnstileEnabled(): boolean {
  return turnstileSiteKey() !== undefined;
}

/** Carrega o script da Cloudflare uma única vez por página. */
function loadTurnstileScript(): Promise<void> {
  if (window.turnstile) {
    return Promise.resolve();
  }
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => {
        // Falha não fica cacheada: uma nova montagem tenta de novo.
        scriptPromise = null;
        reject(new Error('Falha ao carregar o script do Turnstile.'));
      };
      document.head.appendChild(script);
    });
  }
  return scriptPromise;
}

type TurnstileProps = {
  onTokenChange: (token: string | null) => void;
  ref?: Ref<TurnstileHandle>;
};

/**
 * Widget do Cloudflare Turnstile (#880), único para os três
 * formulários de auth: modo gerenciado, tema acompanhando o modo
 * de aparência do app (#909 — quem manda é o tema resolvido, nunca
 * o 'auto' da Cloudflare), token de uso único entregue pelo
 * callback. Trocar o tema remove o widget e renderiza de novo no
 * tema novo, descartando o token anterior. Token expirado reseta o widget
 * sozinho (token novo sem o usuário fazer nada); falha ao carregar
 * o script vira erro inline aqui mesmo, sem travar o restante da
 * página. Sem site key no ambiente, não renderiza nada.
 */
export const Turnstile = ({ onTokenChange, ref }: TurnstileProps) => {
  const { resolved } = useThemeMode();
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const tokenChangeRef = useRef(onTokenChange);
  tokenChangeRef.current = onTokenChange;
  const [loadError, setLoadError] = useState(false);

  useImperativeHandle(ref, () => ({
    reset: () => {
      tokenChangeRef.current(null);
      if (window.turnstile && widgetIdRef.current) {
        window.turnstile.reset(widgetIdRef.current);
      }
    },
  }));

  useEffect(() => {
    const siteKey = turnstileSiteKey();
    if (!siteKey || !containerRef.current) {
      return;
    }
    let cancelled = false;
    loadTurnstileScript()
      .then(() => {
        if (cancelled || !containerRef.current || !window.turnstile) {
          return;
        }
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme: resolved,
          callback: (token: string) => tokenChangeRef.current(token),
          'expired-callback': () => {
            // Token venceu sem envio: pede outro ao widget.
            tokenChangeRef.current(null);
            if (window.turnstile && widgetIdRef.current) {
              window.turnstile.reset(widgetIdRef.current);
            }
          },
          'error-callback': () => tokenChangeRef.current(null),
        });
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError(true);
        }
      });
    return () => {
      cancelled = true;
      if (window.turnstile && widgetIdRef.current) {
        // O token é do widget que sai (e do tema dele): descarta
        // antes de remover, para o formulário não reaproveitar um
        // token de um widget que não existe mais (#909).
        tokenChangeRef.current(null);
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [resolved]);

  if (!turnstileEnabled()) {
    return null;
  }

  return (
    <Styled.Wrapper>
      <div ref={containerRef} />
      {loadError && (
        <Styled.LoadError role="alert">
          Não foi possível carregar a confirmação anti-robô. Verifique sua
          conexão e recarregue a página.
        </Styled.LoadError>
      )}
    </Styled.Wrapper>
  );
};
