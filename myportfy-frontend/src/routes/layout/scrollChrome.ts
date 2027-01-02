import { useEffect, useSyncExternalStore, type RefObject } from 'react';

/**
 * Progresso compartilhado do recolhimento das barras do celular
 * (#758): 0 = barras visíveis, 1 = escondidas. A navbar superior e
 * o menu inferior leem o MESMO progresso, então deslizam juntos.
 *
 * A rolagem para baixo soma o deslocamento ao progresso e a para
 * cima subtrai — proporcional desde o primeiro movimento, sem
 * limiar e sem temporizador: parado, nada muda (o retorno é SÓ
 * pela rolagem para cima). 72px de deslocamento escondem por
 * completo. Só vale no celular (≤768px); no desktop o progresso é
 * sempre 0 e as barras nem recebem transform.
 *
 * Quem alimenta o progresso é a rolagem que a tela faz de verdade
 * (#1156): a janela é a fonte padrão, e uma tela cuja rolagem é
 * interna (o post aberto, que rola dentro do diálogo) registra o
 * próprio contêiner como fonte pelo mesmo caminho — a régua é
 * uma só, sem sistema paralelo. Cada fonte guarda a sua última
 * posição, então trocar de fonte não fabrica deslocamento.
 */
export const CHROME_HIDE_DISTANCE = 72;

const MOBILE_QUERY = '(max-width: 768px)';

/** Uma origem de rolagem: sabe ler a posição atual dela. */
type ScrollSource = {
  read: () => number;
  lastY: number;
};

let progress = 0;
let holds = 0;
let listening = false;
let mobileQuery: MediaQueryList | null = null;
const listeners = new Set<() => void>();
const elementSources = new Set<ScrollSource>();

const windowSource: ScrollSource = {
  read: () => window.scrollY,
  lastY: 0,
};

function emit() {
  listeners.forEach((listener) => listener());
}

function isMobile(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  mobileQuery ??= window.matchMedia(MOBILE_QUERY);
  return mobileQuery.matches;
}

function applyScroll(source: ScrollSource) {
  const y = source.read();
  const delta = y - source.lastY;
  source.lastY = y;
  let next = progress;
  if (holds > 0) {
    next = 1;
  } else if (!isMobile() || y <= 0) {
    next = 0;
  } else if (delta !== 0) {
    next = Math.min(1, Math.max(0, progress + delta / CHROME_HIDE_DISTANCE));
  }
  if (next !== progress) {
    progress = next;
    emit();
  }
}

function onWindowScroll() {
  applyScroll(windowSource);
}

function onMobileChange() {
  if (!isMobile() && holds === 0 && progress !== 0) {
    progress = 0;
    emit();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (!listening && typeof window !== 'undefined') {
    listening = true;
    windowSource.lastY = window.scrollY;
    window.addEventListener('scroll', onWindowScroll, { passive: true });
    mobileQuery ??= window.matchMedia?.(MOBILE_QUERY) ?? null;
    mobileQuery?.addEventListener?.('change', onMobileChange);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && listening && typeof window !== 'undefined') {
      listening = false;
      window.removeEventListener('scroll', onWindowScroll);
      mobileQuery?.removeEventListener?.('change', onMobileChange);
    }
  };
}

function getSnapshot(): number {
  return progress;
}

/** Progresso 0..1 do recolhimento das barras (compartilhado). */
export function useScrollChrome(): number {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/**
 * Ao desregistrar um contêiner, a janela reassume como fonte: a
 * posição dela é ressincronizada (a rolagem dela não aconteceu
 * enquanto o contêiner mandava, então não há deslocamento a
 * cobrar) e a régua do topo volta a valer — janela no topo,
 * barras visíveis, como em qualquer tela.
 */
function resyncWindowSource() {
  if (typeof window === 'undefined') return;
  windowSource.lastY = window.scrollY;
  applyScroll(windowSource);
}

/**
 * Registra um contêiner com rolagem própria como fonte do
 * progresso compartilhado (#1156) e devolve a função que o
 * desregistra. A posição inicial é a do registro: abrir a tela já
 * rolada não esconde as barras de uma vez.
 */
export function attachScrollChrome(element: HTMLElement): () => void {
  const source: ScrollSource = {
    read: () => element.scrollTop,
    lastY: element.scrollTop,
  };
  const onScroll = () => applyScroll(source);
  elementSources.add(source);
  element.addEventListener('scroll', onScroll, { passive: true });
  return () => {
    element.removeEventListener('scroll', onScroll);
    elementSources.delete(source);
    resyncWindowSource();
  };
}

/**
 * Liga a rolagem do elemento da ref ao progresso das barras
 * (#1156): é o gancho de quem renderiza o contêiner que rola
 * (hoje, o diálogo do post aberto).
 */
export function useScrollChromeSource(
  ref: RefObject<HTMLElement | null>,
): void {
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    return attachScrollChrome(element);
  }, [ref]);
}

/**
 * Segura as barras escondidas enquanto a trava estiver ativa
 * (#1156, decisão do João de 2026-12-31): respondendo a um tópico
 * no post aberto no celular, o menu inferior NÃO volta por cima do
 * campo de resposta, nem rolando para cima nem voltando ao topo.
 * Sem a trava, vale a régua normal da rolagem. Travar força o
 * progresso a 1 na hora; soltar a última trava ressincroniza as
 * fontes (a rolagem feita durante a trava não vira deslocamento a
 * cobrar) e a régua volta a valer do ponto em que está.
 */
export function holdScrollChrome(): () => void {
  holds += 1;
  if (progress !== 1) {
    progress = 1;
    emit();
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    holds -= 1;
    if (holds === 0) {
      if (typeof window !== 'undefined') {
        windowSource.lastY = window.scrollY;
      }
      elementSources.forEach((source) => {
        source.lastY = source.read();
      });
    }
  };
}

/** Mantém as barras escondidas enquanto `active` for verdade. */
export function useScrollChromeHold(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    return holdScrollChrome();
  }, [active]);
}

/** Zera o estado do módulo (testes). */
export function resetScrollChrome(): void {
  progress = 0;
  holds = 0;
  windowSource.lastY = 0;
  elementSources.forEach((source) => {
    source.lastY = source.read();
  });
  mobileQuery = null;
}
