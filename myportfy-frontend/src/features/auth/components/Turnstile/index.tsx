import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from 'react';
import { useIsFetching, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '../../../../shared/api/query-keys';
import { useThemeMode } from '../../../../shared/ui/styles/theme-mode';
import { useAuthConfig } from '../../hooks/useAuthConfig';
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

/**
 * Token emitido localmente no modo de teste (#1231): o servidor
 * anuncia o modo pelo `/auth/config` e valida o token no dublê
 * local do siteverify, que aprova qualquer token não vazio sob a
 * secret de teste. Nenhum script externo é carregado nesse modo.
 */
export const TURNSTILE_TEST_WIDGET_TOKEN = 'test-widget-token';

let scriptPromise: Promise<void> | null = null;

/**
 * Site key do ambiente (env pública, par da secret do back). Ela
 * sozinha não liga nem desliga o desafio: quem decide é o
 * servidor, e os formulários combinam os dois sinais em
 * {@link useCaptchaChallenge} (#905). Sem site key, este
 * componente, isolado, não renderiza nada.
 */
export function turnstileSiteKey(): string | undefined {
  const key = import.meta.env.VITE_TURNSTILE_SITE_KEY;
  return key && key.trim() ? key.trim() : undefined;
}

export function turnstileEnabled(): boolean {
  return turnstileSiteKey() !== undefined;
}

/**
 * Estado do desafio para os formulários (#905), combinando a fonte
 * única (o servidor, via `/auth/config`) com a site key local:
 *
 * - `enabled`: o servidor exige e há site key — widget e trava
 *   pelo token, como sempre.
 * - `disabled`: o servidor não exige — sem widget e sem trava,
 *   mesmo que o ambiente tenha site key sobrando.
 * - `misconfigured`: o servidor exige, mas não há site key — o
 *   widget nunca existiria; o formulário mostra o erro de
 *   configuração em vez de submeter para um beco.
 * - `unavailable`: a consulta à fonte única falhou de forma
 *   persistente (depois das tentativas do react-query) e não há
 *   resposta em cache — ninguém sabe se o servidor exige o
 *   desafio, então o formulário mostra o erro de carregamento e
 *   trava o envio, em vez de submeter às cegas para o 403 (#961).
 *
 * Enquanto a configuração não respondeu, vale a site key, que é o
 * comportamento anterior: com o par consistente, nada muda em
 * nenhum momento. Resposta já em cache continua valendo mesmo se
 * uma reconsulta falhar — só a falha sem resposta nenhuma vira
 * `unavailable`, e uma reconsulta que volta recupera o estado
 * normal sem recarregar a página.
 */
export type CaptchaChallenge =
  'enabled' | 'disabled' | 'misconfigured' | 'unavailable';

export function useCaptchaChallenge(): CaptchaChallenge {
  const { data, isError } = useAuthConfig();
  const hasSiteKey = turnstileSiteKey() !== undefined;
  if (data !== undefined) {
    if (!data.captchaRequired) {
      return 'disabled';
    }
    return hasSiteKey ? 'enabled' : 'misconfigured';
  }
  if (isError) {
    return 'unavailable';
  }
  return hasSiteKey ? 'enabled' : 'disabled';
}

/**
 * Erro de configuração do desafio (#905): o servidor exige a
 * confirmação anti-robô, mas esta página não tem a site key para
 * exibi-la. Ocupa o lugar do widget nos formulários, com o envio
 * travado — nunca um formulário que submete para um beco.
 */
export const TurnstileConfigError = () => (
  <Styled.Wrapper>
    <Styled.LoadError role="alert">
      A proteção anti-robô está ativa no servidor, mas não foi configurada nesta
      página. Não dá para continuar por aqui agora. Tente novamente mais tarde.
    </Styled.LoadError>
  </Styled.Wrapper>
);

/**
 * Erro de carregamento da configuração do desafio (#961): a
 * consulta ao `/auth/config` falhou de forma persistente, então o
 * formulário não sabe se o desafio é exigido — mostra o erro no
 * lugar do widget, com o envio travado, e oferece a reconsulta:
 * se a consulta volta, o estado normal retorna sem recarregar a
 * página. Não é o erro de configuração acima: aqui nada está
 * dessincronizado, a configuração só não chegou.
 *
 * A reconsulta sai pelo QueryClient, sem assinar a consulta aqui:
 * este componente monta condicionalmente (só no estado de erro), e
 * um observador novo da consulta em erro dispararia a reconsulta
 * da montagem em laço com o próprio estado que o exibe.
 */
export const TurnstileConfigLoadError = () => {
  const queryClient = useQueryClient();
  const isRetrying = useIsFetching({ queryKey: queryKeys.authConfig }) > 0;
  return (
    <Styled.Wrapper>
      <Styled.LoadError role="alert">
        Não foi possível carregar a configuração da proteção anti-robô.
        Verifique sua conexão e tente novamente.
      </Styled.LoadError>
      <Styled.RetryButton
        type="button"
        onClick={() =>
          void queryClient.refetchQueries({ queryKey: queryKeys.authConfig })
        }
        disabled={isRetrying}
      >
        Tentar novamente
      </Styled.RetryButton>
    </Styled.Wrapper>
  );
};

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
  const { data: authConfig } = useAuthConfig();
  const testWidget = authConfig?.captchaTestWidget === true;
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const tokenChangeRef = useRef(onTokenChange);
  tokenChangeRef.current = onTokenChange;
  const [loadError, setLoadError] = useState(false);

  useImperativeHandle(ref, () => ({
    reset: () => {
      tokenChangeRef.current(null);
      if (testWidget) {
        // Token novo no ato: no modo de teste não há widget para
        // resetar, e o formulário espera um token fresco (#1231).
        tokenChangeRef.current(TURNSTILE_TEST_WIDGET_TOKEN);
        return;
      }
      if (window.turnstile && widgetIdRef.current) {
        window.turnstile.reset(widgetIdRef.current);
      }
    },
  }));

  // Modo de teste (#1231): emite o token local assim que o servidor
  // anuncia o modo, sem script nem iframe do provedor.
  useEffect(() => {
    if (testWidget) {
      tokenChangeRef.current(TURNSTILE_TEST_WIDGET_TOKEN);
    }
  }, [testWidget]);

  useEffect(() => {
    if (testWidget) {
      return;
    }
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
  }, [resolved, testWidget]);

  if (!turnstileEnabled() || testWidget) {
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
