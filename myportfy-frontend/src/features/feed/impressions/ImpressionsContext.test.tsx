import { useEffect, useRef } from 'react';
import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ImpressionsProvider,
  useImpressionRegister,
} from './ImpressionsContext';
import { markPostViewed } from './tracker';

vi.mock('./tracker', () => ({ markPostViewed: vi.fn() }));

type EntryLike = Partial<IntersectionObserverEntry> & {
  target: Element;
};

class FakeObserver {
  static instances: FakeObserver[] = [];

  callback: IntersectionObserverCallback;

  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
    FakeObserver.instances.push(this);
  }

  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();

  emit(entries: EntryLike[]) {
    this.callback(
      entries as IntersectionObserverEntry[],
      this as unknown as IntersectionObserver,
    );
  }
}

function Card({ id }: { id: string }) {
  const register = useImpressionRegister();
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element || !register) return;
    register(element, id);
    return () => register(null, id);
  }, [register, id]);
  return <div ref={ref}>card {id}</div>;
}

function entry(target: Element, ratio: number, rectHeight: number): EntryLike {
  return {
    target,
    isIntersecting: ratio > 0,
    intersectionRatio: ratio,
    intersectionRect: { height: rectHeight } as DOMRectReadOnly,
  };
}

describe('ImpressionsProvider', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    FakeObserver.instances = [];
    globalThis.IntersectionObserver =
      FakeObserver as unknown as typeof IntersectionObserver;
    vi.mocked(markPostViewed).mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function renderCard(id = 'post-1') {
    const utils = render(
      <ImpressionsProvider>
        <Card id={id} />
      </ImpressionsProvider>,
    );
    const observer = FakeObserver.instances[0];
    const element = utils.container.querySelector('div') as Element;
    return { observer, element };
  }

  it('conta após 1s contínuo com ≥50% do card visível', () => {
    const { observer, element } = renderCard();
    observer.emit([entry(element, 0.6, 300)]);
    vi.advanceTimersByTime(999);
    expect(markPostViewed).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(markPostViewed).toHaveBeenCalledWith('post-1');
  });

  it('zera o cronômetro quando o card sai da tela antes de 1s', () => {
    const { observer, element } = renderCard();
    observer.emit([entry(element, 0.6, 300)]);
    vi.advanceTimersByTime(600);
    observer.emit([entry(element, 0, 0)]);
    vi.advanceTimersByTime(2_000);
    expect(markPostViewed).not.toHaveBeenCalled();
  });

  it('post alto conta cobrindo ≥50% da viewport mesmo com ratio baixo', () => {
    const { observer, element } = renderCard();
    // innerHeight do jsdom é 768; 400px de interseção > 50%.
    observer.emit([entry(element, 0.3, 400)]);
    vi.advanceTimersByTime(1_000);
    expect(markPostViewed).toHaveBeenCalledWith('post-1');
  });

  it('aba oculta ou modal por cima adia a contagem', () => {
    const { observer, element } = renderCard();
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    document.body.appendChild(dialog);
    observer.emit([entry(element, 0.8, 300)]);
    vi.advanceTimersByTime(1_000);
    expect(markPostViewed).not.toHaveBeenCalled();
    dialog.remove();
    vi.advanceTimersByTime(500);
    expect(markPostViewed).toHaveBeenCalledWith('post-1');
  });
});
