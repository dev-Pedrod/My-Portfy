import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { ThemeProvider } from 'styled-components';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MentionTextarea } from './MentionTextarea';
import RichTextEditor from '../rich-text/RichTextEditor';
import { theme } from '../ui/styles/theme';

function renderWithTheme(ui: ReactElement) {
  return render(<ThemeProvider theme={theme}>{ui}</ThemeProvider>);
}

function typeInEditor(editor: HTMLElement, text: string) {
  editor.innerHTML = '<p>' + text + '</p>';
  const node = editor.querySelector('p')!.firstChild!;
  const selection = window.getSelection()!;
  const range = document.createRange();
  range.setStart(node, text.length);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
  fireEvent.input(editor);
}

const categories = [
  { id: 1, name: 'Carreira' },
  { id: 2, name: 'Comunidade' },
  { id: 3, name: 'Design' },
];

const users = [
  {
    id: 'user-1',
    label: '@ana',
    sublabel: 'Ana',
    insert: '@ana ',
  },
  {
    id: 'user-2',
    label: '@bia',
    sublabel: 'Bia',
    insert: '@bia ',
  },
];

/**
 * Posição do editor e do caractere # ou @ na viewport (jsdom não faz
 * layout). O caret fica dentro da área de texto, abaixo do topo do editor.
 */
let caret = { left: 150, top: 440, bottom: 460 };

function placeEditor(
  top: number,
  bottom: number,
  caretBox: { left: number; top: number; bottom: number } = {
    left: 150,
    top: top + 40,
    bottom: top + 60,
  },
) {
  caret = caretBox;
  const rect = {
    left: caret.left,
    right: caret.left + 8,
    top: caret.top,
    bottom: caret.bottom,
    width: 8,
    height: caret.bottom - caret.top,
    x: caret.left,
    y: caret.top,
    toJSON: () => ({}),
  } as DOMRect;
  Object.defineProperty(Range.prototype, 'getBoundingClientRect', {
    configurable: true,
    value: () => rect,
  });
  Object.defineProperty(Range.prototype, 'getClientRects', {
    configurable: true,
    value: () => [rect],
  });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    function (this: HTMLElement) {
      const isWrap =
        this.contains(
          this.ownerDocument.querySelector('[aria-label="Conteúdo"]'),
        ) &&
        this !== this.ownerDocument.querySelector('[aria-label="Conteúdo"]');
      const rect = isWrap
        ? {
            top,
            bottom,
            left: 20,
            right: 370,
            width: 350,
            height: bottom - top,
          }
        : { top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 };
      return {
        ...rect,
        x: rect.left,
        y: rect.top,
        toJSON: () => rect,
      } as DOMRect;
    },
  );
}

/**
 * Retângulos diferentes para o fim de um nó de texto (posição colapsada
 * depois do último caractere) e para o caractere da marcação.
 */
function mockMarkerRects(
  endOfNode: { left: number; top: number; bottom: number },
  marker: { left: number; top: number; bottom: number },
) {
  const toRect = (box: { left: number; top: number; bottom: number }) =>
    ({
      left: box.left,
      right: box.left + 8,
      top: box.top,
      bottom: box.bottom,
      width: 8,
      height: box.bottom - box.top,
      x: box.left,
      y: box.top,
      toJSON: () => ({}),
    }) as DOMRect;
  const pick = function (this: Range) {
    const node = this.startContainer;
    const atEnd =
      this.collapsed &&
      node.nodeType === Node.TEXT_NODE &&
      this.startOffset === (node.textContent?.length ?? 0);
    return toRect(atEnd ? endOfNode : marker);
  };
  Object.defineProperty(Range.prototype, 'getBoundingClientRect', {
    configurable: true,
    value: pick,
  });
  Object.defineProperty(Range.prototype, 'getClientRects', {
    configurable: true,
    value: function (this: Range) {
      return [pick.call(this)];
    },
  });
}

function renderComposer(fetchUsers = vi.fn(async () => users)) {
  renderWithTheme(
    <RichTextEditor
      value=""
      onChange={() => {}}
      ariaLabel="Conteúdo"
      tags={{ categories, fetchUsers }}
    />,
  );
  return screen.getByLabelText('Conteúdo');
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('#1179 sugestões do composer acima da marcação', () => {
  it('SUG-01 SUG-03 SUG-14 SUG-16 #1179 a lista de categorias abre acima da marcação, em portal fora dele', () => {
    placeEditor(400, 560);
    const editor = renderComposer();
    typeInEditor(editor, '#');

    const list = screen.getByRole('listbox', { name: 'Sugestões' });
    expect(list.parentElement).toBe(document.body);
    expect(editor.parentElement!.contains(list)).toBe(false);
    expect(getComputedStyle(list).position).toBe('fixed');
    expect(list.dataset.side).toBe('above');
    // Base da lista acima do topo do editor (400px), com folga.
    expect(list.style.bottom).toBe(window.innerHeight - caret.top + 4 + 'px');
    expect(list.style.left).toBe(caret.left + 'px');
    expect(list.style.top).toBe('');
  });

  it.each([
    ['Enter', '<div>#</div>'],
    ['Shift+Enter', '<br>#'],
  ])(
    'SUG-17 #1179 com o # no início da segunda linha depois de %s, a lista fica acima dessa linha e alinhada ao #',
    (_key, secondLine) => {
      placeEditor(400, 560);
      // Fim da primeira linha e início da segunda têm retângulos diferentes.
      mockMarkerRects(
        { left: 320, top: 440, bottom: 460 },
        { left: 150, top: 464, bottom: 484 },
      );
      const editor = renderComposer();
      editor.innerHTML = 'Olá pessoal&nbsp;' + secondLine;
      const line = editor.lastChild!;
      const text = (line.nodeType === Node.TEXT_NODE ? line : line.firstChild)!;
      const selection = window.getSelection()!;
      const range = document.createRange();
      range.setStart(text, 1);
      range.collapse(true);
      selection.removeAllRanges();
      selection.addRange(range);
      fireEvent.input(editor);

      const list = screen.getByRole('listbox', { name: 'Sugestões' });
      expect(list.dataset.side).toBe('above');
      expect(list.style.bottom).toBe(window.innerHeight - 464 + 4 + 'px');
      expect(list.style.left).toBe('150px');
    },
  );

  it('SUG-17 #1179 com o # no início da primeira linha, a lista fica acima dessa linha e alinhada ao #', () => {
    placeEditor(400, 560);
    mockMarkerRects(
      { left: 320, top: 440, bottom: 460 },
      { left: 150, top: 440, bottom: 460 },
    );
    const editor = renderComposer();
    typeInEditor(editor, '#');

    const list = screen.getByRole('listbox', { name: 'Sugestões' });
    expect(list.style.bottom).toBe(window.innerHeight - 440 + 4 + 'px');
    expect(list.style.left).toBe('150px');
  });

  it('SUG-02 #1179 a lista de usuários abre acima da marcação', async () => {
    placeEditor(400, 560);
    const editor = renderComposer();
    typeInEditor(editor, '@');

    const list = await screen.findByRole('listbox', { name: 'Sugestões' });
    expect(list.parentElement).toBe(document.body);
    expect(list.dataset.side).toBe('above');
    expect(list.style.bottom).toBe(window.innerHeight - caret.top + 4 + 'px');
    expect(list.style.left).toBe(caret.left + 'px');
  });

  it('SUG-05 #1179 com pouco espaço acima, a lista continua acima com a altura limitada', () => {
    placeEditor(120, 280);
    const editor = renderComposer();
    typeInEditor(editor, '#');

    const list = screen.getByRole('listbox', { name: 'Sugestões' });
    expect(list.dataset.side).toBe('above');
    // 160px até o topo da linha do #, menos a folga (4px) e a margem (8px).
    expect(list.style.maxHeight).toBe('148px');
  });

  it('SUG-05 #1179 sem espaço para uma opção acima, a lista abre abaixo da linha da marcação', () => {
    placeEditor(30, 190, { left: 150, top: 50, bottom: 70 });
    const editor = renderComposer();
    typeInEditor(editor, '#');

    const list = screen.getByRole('listbox', { name: 'Sugestões' });
    expect(list.dataset.side).toBe('below');
    expect(list.style.top).toBe('74px');
    expect(list.style.bottom).toBe('');
  });

  it('SUG-11 #1179 a lista acompanha a marcação quando a página rola', () => {
    placeEditor(400, 560);
    const editor = renderComposer();
    typeInEditor(editor, '#');

    const list = screen.getByRole('listbox', { name: 'Sugestões' });
    expect(list.style.bottom).toBe(window.innerHeight - caret.top + 4 + 'px');

    // A rolagem sobe a marcação 100px; a lista precisa subir junto.
    placeEditor(300, 460);
    act(() => {
      window.dispatchEvent(new Event('scroll'));
    });
    expect(list.dataset.side).toBe('above');
    expect(list.style.bottom).toBe(window.innerHeight - caret.top + 4 + 'px');
    expect(list.style.left).toBe(caret.left + 'px');
  });

  it('SUG-06 SUG-07 #1179 mostra o balão Carregando acima da marcação enquanto busca usuários e troca pela lista', async () => {
    vi.useFakeTimers();
    placeEditor(400, 560);
    let resolve: (value: typeof users) => void = () => {};
    const fetchUsers = vi.fn(
      () =>
        new Promise<typeof users>((done) => {
          resolve = done;
        }),
    );
    const editor = renderComposer(fetchUsers);
    typeInEditor(editor, '@');

    const tip = screen.getByRole('status');
    expect(tip).toHaveTextContent('Carregando');
    expect(tip.parentElement).toBe(document.body);
    expect(tip.style.bottom).toBe(window.innerHeight - caret.top + 4 + 'px');
    expect(tip.style.left).toBe(caret.left + 'px');

    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    expect(fetchUsers).toHaveBeenCalled();
    expect(screen.getByRole('status')).toBeInTheDocument();

    await act(async () => {
      resolve(users);
    });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByRole('listbox', { name: 'Sugestões' })).toBeVisible();
  });

  it('SUG-08 #1179 o balão some quando a busca falha ou volta vazia', async () => {
    vi.useFakeTimers();
    placeEditor(400, 560);
    const fetchUsers = vi.fn(async () => {
      throw new Error('falhou');
    });
    const editor = renderComposer(fetchUsers);
    typeInEditor(editor, '@');
    expect(screen.getByRole('status')).toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('SUG-08 #1179 o balão some quando a pessoa apaga o @', () => {
    vi.useFakeTimers();
    placeEditor(400, 560);
    const editor = renderComposer();
    typeInEditor(editor, '@');
    expect(screen.getByRole('status')).toBeInTheDocument();
    editor.innerHTML = '';
    fireEvent.input(editor);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('SUG-12 #1179 a lista de categorias não mostra o balão Carregando', () => {
    placeEditor(400, 560);
    const editor = renderComposer();
    typeInEditor(editor, '#');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByRole('listbox', { name: 'Sugestões' })).toBeVisible();
  });

  it('SUG-09 #1179 escolher uma opção da lista acima insere a categoria', () => {
    placeEditor(400, 560);
    const onChange = vi.fn();
    renderWithTheme(
      <RichTextEditor
        value=""
        onChange={onChange}
        ariaLabel="Conteúdo"
        tags={{ categories }}
      />,
    );
    const editor = screen.getByLabelText('Conteúdo');
    typeInEditor(editor, '#Des');
    fireEvent.mouseDown(screen.getByRole('option', { name: /#Design/ }));
    expect(editor.querySelector('.tag-chip')?.textContent).toBe('#Design');
  });

  it('SUG-10 #1179 o campo expõe a lista como combobox e as setas mudam a opção ativa', async () => {
    placeEditor(400, 560);
    const editor = renderComposer();
    expect(editor).toHaveAttribute('aria-expanded', 'false');
    expect(editor).toHaveAttribute('aria-autocomplete', 'list');
    typeInEditor(editor, '#');

    const list = screen.getByRole('listbox', { name: 'Sugestões' });
    expect(editor).toHaveAttribute('aria-expanded', 'true');
    expect(editor).toHaveAttribute('aria-controls', list.id);
    const options = screen.getAllByRole('option');
    expect(editor).toHaveAttribute('aria-activedescendant', options[0].id);

    fireEvent.keyDown(editor, { key: 'ArrowDown' });
    expect(editor).toHaveAttribute('aria-activedescendant', options[1].id);
    expect(options[1]).toHaveAttribute('aria-selected', 'true');

    fireEvent.keyDown(editor, { key: 'Enter' });
    expect(editor.querySelector('.tag-chip')?.textContent).toBe('#Comunidade');
    expect(editor).toHaveAttribute('aria-expanded', 'false');
  });

  it('SUG-13 #1179 #1187 o comentário abre a lista de usuários abaixo do campo, em portal fora do cartão', async () => {
    vi.useFakeTimers();
    renderWithTheme(
      <MentionTextarea
        aria-label="Novo comentário"
        value=""
        onValueChange={() => {}}
        providers={{ categories: [], fetchUsers: async () => users }}
      />,
    );
    const field = screen.getByRole('textbox', { name: 'Novo comentário' });
    field.innerHTML = '@';
    const node = field.firstChild!;
    const selection = window.getSelection()!;
    const range = document.createRange();
    range.setStart(node, 1);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
    fireEvent.input(field);

    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    const list = screen.getByRole('listbox', { name: 'Sugestões' });
    // #1187: em portal no body, a lista não fica presa ao contexto
    // do cartão (a versão absoluta de #1179 ficava atrás da
    // publicação seguinte no feed). O balão Carregando durante a
    // busca segue a regra compartilhada com o composer (SUG-06).
    expect(field.parentElement!.contains(list)).toBe(false);
    expect(document.body.contains(list)).toBe(true);
    expect(getComputedStyle(list).position).toBe('fixed');
    expect(list.dataset.side).toBe('below');
  });

  it('SUG-18 #1187 sem espaço para uma opção abaixo, a lista do comentário abre acima da linha', async () => {
    vi.useFakeTimers();
    // Editor colado no fim da viewport (768px): a marcação fica a
    // 700px do topo e sobram 36px abaixo, menos que uma opção.
    const marker = { left: 150, top: 700, bottom: 720 };
    const rect = {
      left: marker.left,
      right: marker.left + 8,
      top: marker.top,
      bottom: marker.bottom,
      width: 8,
      height: marker.bottom - marker.top,
      x: marker.left,
      y: marker.top,
      toJSON: () => ({}),
    } as DOMRect;
    Object.defineProperty(Range.prototype, 'getBoundingClientRect', {
      configurable: true,
      value: () => rect,
    });
    Object.defineProperty(Range.prototype, 'getClientRects', {
      configurable: true,
      value: () => [rect],
    });
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        const field = this.ownerDocument.querySelector(
          '[aria-label="Novo comentário"]',
        );
        const isWrap = field !== null && this.contains(field) && this !== field;
        const box = isWrap
          ? {
              top: 690,
              bottom: 730,
              left: 20,
              right: 370,
              width: 350,
              height: 40,
            }
          : { top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 };
        return {
          ...box,
          x: box.left,
          y: box.top,
          toJSON: () => box,
        } as DOMRect;
      },
    );
    renderWithTheme(
      <MentionTextarea
        aria-label="Novo comentário"
        value=""
        onValueChange={() => {}}
        providers={{ categories: [], fetchUsers: async () => users }}
      />,
    );
    const field = screen.getByRole('textbox', { name: 'Novo comentário' });
    field.innerHTML = '@';
    const node = field.firstChild!;
    const selection = window.getSelection()!;
    const range = document.createRange();
    range.setStart(node, 1);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
    fireEvent.input(field);

    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    const list = screen.getByRole('listbox', { name: 'Sugestões' });
    expect(list.dataset.side).toBe('above');
    expect(document.body.contains(list)).toBe(true);
  });

  it('SUG-19 #1187 com o campo no fim da tela, a lista do comentário abre inteira deslizando para cima', async () => {
    vi.useFakeTimers();
    // Viewport de 768px e a marcação a 580px do topo: abaixo
    // sobram 176px, menos que a altura natural de seis opções. A
    // versão que cortava a altura pelo espaço deixava as opções
    // de baixo fora da área pintada da lista (E2E da #1187).
    const marker = { left: 150, top: 560, bottom: 580 };
    const rect = {
      left: marker.left,
      right: marker.left + 8,
      top: marker.top,
      bottom: marker.bottom,
      width: 8,
      height: marker.bottom - marker.top,
      x: marker.left,
      y: marker.top,
      toJSON: () => ({}),
    } as DOMRect;
    Object.defineProperty(Range.prototype, 'getBoundingClientRect', {
      configurable: true,
      value: () => rect,
    });
    Object.defineProperty(Range.prototype, 'getClientRects', {
      configurable: true,
      value: () => [rect],
    });
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        const field = this.ownerDocument.querySelector(
          '[aria-label="Novo comentário"]',
        );
        const isWrap = field !== null && this.contains(field) && this !== field;
        const box = isWrap
          ? {
              top: 550,
              bottom: 590,
              left: 20,
              right: 370,
              width: 350,
              height: 40,
            }
          : { top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 };
        return {
          ...box,
          x: box.left,
          y: box.top,
          toJSON: () => box,
        } as DOMRect;
      },
    );
    const sixUsers = Array.from({ length: 6 }, (_, index) => ({
      id: `user-x${index}`,
      label: `@user${index}`,
      sublabel: `User ${index}`,
      insert: `@user${index} `,
    }));
    renderWithTheme(
      <MentionTextarea
        aria-label="Novo comentário"
        value=""
        onValueChange={() => {}}
        providers={{ categories: [], fetchUsers: async () => sixUsers }}
      />,
    );
    const field = screen.getByRole('textbox', { name: 'Novo comentário' });
    field.innerHTML = '@';
    const node = field.firstChild!;
    const selection = window.getSelection()!;
    const range = document.createRange();
    range.setStart(node, 1);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
    fireEvent.input(field);

    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    const list = screen.getByRole('listbox', { name: 'Sugestões' });
    expect(list.dataset.side).toBe('below');
    // Altura natural (seis opções, teto de 302) e o topo deslizado
    // para a lista caber inteira na tela: 768 - 8 - 302 = 458.
    expect(list.style.maxHeight).toBe('302px');
    expect(list.style.top).toBe('458px');
  });
});
