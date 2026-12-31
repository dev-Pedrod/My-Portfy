import { fireEvent, render, screen } from '@testing-library/react';
import { useRef, useState, type ReactElement } from 'react';
import { ThemeProvider } from 'styled-components';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MentionTextarea } from './MentionTextarea';
import { theme } from '../ui/styles/theme';

/**
 * #1215: no celular, a lista de @ dos comentários ficava alinhada à
 * área de digitação (estreita, entre os botões do composer), cortava
 * nomes longos como @cecilia.xavier e mostrava rolagem horizontal.
 * A lista passa a se ancorar na caixa inteira do composer, passada
 * por suggestionsAnchorRef. O jsdom não faz layout: as caixas da
 * barra e do campo são simuladas nos valores do relato (390px).
 */

const users = [
  {
    id: 'user-1',
    label: '@cecilia.xavier',
    sublabel: 'Cecília Fernanda Xavier de Oliveira',
    insert: '@cecilia.xavier ',
  },
  { id: 'user-2', label: '@ana', sublabel: 'Ana', insert: '@ana ' },
];

function renderWithTheme(ui: ReactElement) {
  return render(<ThemeProvider theme={theme}>{ui}</ThemeProvider>);
}

/** Composer com a caixa inteira (banner + linha) e o campo dentro. */
function Composer() {
  const [text, setText] = useState('');
  const boxRef = useRef<HTMLFormElement | null>(null);
  return (
    <form data-testid="composer-box" ref={boxRef}>
      <div>Respondendo a @cecilia.xavier</div>
      <MentionTextarea
        value={text}
        onValueChange={setText}
        providers={{ categories: [], fetchUsers: async () => users }}
        suggestionsAnchorRef={boxRef}
        aria-label="Novo comentário"
      />
    </form>
  );
}

/** Caixa inteira do composer em 390px: margens de 16px de cada lado. */
let box = { left: 16, top: 300, bottom: 356, width: 358 };
/** Área de digitação: começa depois do botão de anexar e termina antes do de enviar. */
const wrap = { left: 64, top: 316, bottom: 348, width: 262 };

function mockLayout(listHeight: number) {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    function (this: HTMLElement) {
      const field = this.ownerDocument.querySelector(
        '[aria-label="Novo comentário"]',
      );
      let rect = { left: 0, top: 0, bottom: 0, width: 0 };
      if (this.dataset.testid === 'composer-box') {
        rect = box;
      } else if (field && this !== field && this.contains(field)) {
        // O Wrap do campo (e qualquer ancestral entre ele e a caixa).
        rect = wrap;
      }
      return {
        left: rect.left,
        right: rect.left + rect.width,
        top: rect.top,
        bottom: rect.bottom,
        width: rect.width,
        height: rect.bottom - rect.top,
        x: rect.left,
        y: rect.top,
        toJSON: () => rect,
      } as DOMRect;
    },
  );
  Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
    configurable: true,
    get() {
      return (this as HTMLElement).getAttribute('role') === 'listbox'
        ? listHeight
        : 0;
    },
  });
}

async function openList() {
  const campo = screen.getByRole('textbox', { name: 'Novo comentário' });
  campo.textContent = '@';
  const range = document.createRange();
  range.setStart(campo.firstChild!, 1);
  range.collapse(true);
  const selection = window.getSelection()!;
  selection.removeAllRanges();
  selection.addRange(range);
  fireEvent.input(campo);
  return screen.findByRole('listbox', { name: 'Sugestões' });
}

afterEach(() => {
  vi.restoreAllMocks();
  box = { left: 16, top: 300, bottom: 356, width: 358 };
  Object.defineProperty(window, 'innerHeight', {
    configurable: true,
    value: 844,
  });
});

describe('#1215 lista de @ ancorada na caixa inteira do composer', () => {
  it('#1215 com espaço abaixo, a lista usa a largura e o recuo da caixa inteira, não os da área de digitação', async () => {
    mockLayout(186);
    renderWithTheme(<Composer />);
    const list = await openList();
    expect(list.dataset.side).toBe('below');
    expect(list.style.left).toBe(box.left + 4 + 'px');
    expect(list.style.width).toBe(box.width - 8 + 'px');
    expect(list.style.top).toBe(box.bottom + 4 + 'px');
    // Os valores do defeito (área de digitação estreita) não valem mais.
    expect(list.style.left).not.toBe(wrap.left + 4 + 'px');
    expect(list.style.width).not.toBe(wrap.width - 8 + 'px');
  });

  it('#1215 sem espaço abaixo, a lista abre acima da caixa inteira e não cobre o aviso "Respondendo a"', async () => {
    mockLayout(186);
    box = { left: 16, top: 700, bottom: 756, width: 358 };
    renderWithTheme(<Composer />);
    const list = await openList();
    expect(list.dataset.side).toBe('above');
    expect(list.style.bottom).toBe(window.innerHeight - box.top + 4 + 'px');
    expect(list.style.top).toBe('');
    // O fundo da lista fica acima do topo da caixa: o banner, que
    // está dentro da caixa e acima do campo, continua visível.
    const listBottomOnScreen =
      window.innerHeight - Number.parseInt(list.style.bottom, 10);
    expect(listBottomOnScreen).toBeLessThanOrEqual(box.top);
  });

  it('#1215 a altura máxima da lista acomoda quatro opções inteiras, sem cortar a última no meio', async () => {
    mockLayout(186);
    renderWithTheme(<Composer />);
    const list = await openList();
    // 18.6rem declarados; o jsdom computa com a raiz dele de 16px.
    // Com os 18rem de antes, computaria 288px e a 4ª opção cortava.
    expect(getComputedStyle(list).maxHeight).toBe('297.6px');
  });

  it('#1215 @ e nome de exibição podem quebrar em vez de estourar a largura da lista', async () => {
    mockLayout(186);
    renderWithTheme(<Composer />);
    const list = await openList();
    const option = list.querySelector('[role="option"]')!;
    const strong = option.querySelector('strong')!;
    const span = option.querySelector('span')!;
    expect(strong.textContent).toBe('@cecilia.xavier');
    expect(span.textContent).toBe('Cecília Fernanda Xavier de Oliveira');
    for (const part of [strong, span]) {
      expect(getComputedStyle(part).minWidth).toBe('0px');
      expect(getComputedStyle(part).overflowWrap).toBe('anywhere');
    }
  });
});
