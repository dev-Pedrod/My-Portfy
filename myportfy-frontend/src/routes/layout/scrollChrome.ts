import { useSyncExternalStore } from 'react';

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
 */
export const CHROME_HIDE_DISTANCE = 72;

const MOBILE_QUERY = '(max-width: 768px)';

let progress = 0;
let lastY = 0;
let listening = false;
let mobileQuery: MediaQueryList | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function isMobile(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  mobileQuery ??= window.matchMedia(MOBILE_QUERY);
  return mobileQuery.matches;
}

function onScroll() {
  const y = window.scrollY;
  const delta = y - lastY;
  lastY = y;
  let next = progress;
  if (!isMobile() || y <= 0) {
    next = 0;
  } else if (delta !== 0) {
    next = Math.min(
      1,
      Math.max(0, progress + delta / CHROME_HIDE_DISTANCE),
    );
  }
  if (next !== progress) {
    progress = next;
    emit();
  }
}

function onMobileChange() {
  if (!isMobile() && progress !== 0) {
    progress = 0;
    emit();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (!listening && typeof window !== 'undefined') {
    listening = true;
    lastY = window.scrollY;
    window.addEventListener('scroll', onScroll, { passive: true });
    mobileQuery ??= window.matchMedia?.(MOBILE_QUERY) ?? null;
    mobileQuery?.addEventListener?.('change', onMobileChange);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && listening && typeof window !== 'undefined') {
      listening = false;
      window.removeEventListener('scroll', onScroll);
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

/** Zera o estado do módulo (testes). */
export function resetScrollChrome(): void {
  progress = 0;
  lastY = 0;
  mobileQuery = null;
}
