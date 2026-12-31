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

/** Posição do editor do composer na viewport (jsdom não faz layout). */
function placeEditor(top: number, bottom: number) {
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

describe('#1179 sugestões do composer acima do editor', () => {
  it('SUG-01 SUG-03 #1179 a lista de categorias abre acima do editor, em portal fora dele', () => {
    placeEditor(400, 560);
    const editor = renderComposer();
    typeInEditor(editor, '#');

    const list = screen.getByRole('listbox', { name: 'Sugestões' });
    expect(list.parentElement).toBe(document.body);
    expect(editor.parentElement!.contains(list)).toBe(false);
    expect(getComputedStyle(list).position).toBe('fixed');
    expect(list.dataset.side).toBe('above');
    // Base da lista acima do topo do editor (400px), com folga.
    expect(list.style.bottom).toBe(window.innerHeight - 400 + 4 + 'px');
    expect(list.style.top).toBe('');
  });

  it('SUG-02 #1179 a lista de usuários abre acima do editor', async () => {
    placeEditor(400, 560);
    const editor = renderComposer();
    typeInEditor(editor, '@');

    const list = await screen.findByRole('listbox', { name: 'Sugestões' });
    expect(list.parentElement).toBe(document.body);
    expect(list.dataset.side).toBe('above');
    expect(list.style.bottom).toBe(window.innerHeight - 400 + 4 + 'px');
  });

  it('SUG-05 #1179 com pouco espaço acima, a lista continua acima com a altura limitada', () => {
    placeEditor(120, 280);
    const editor = renderComposer();
    typeInEditor(editor, '#');

    const list = screen.getByRole('listbox', { name: 'Sugestões' });
    expect(list.dataset.side).toBe('above');
    // 120px até o topo, menos a folga (4px) e a margem (8px).
    expect(list.style.maxHeight).toBe('108px');
  });

  it('SUG-05 #1179 sem espaço para uma opção acima, a lista abre abaixo do editor', () => {
    placeEditor(30, 190);
    const editor = renderComposer();
    typeInEditor(editor, '#');

    const list = screen.getByRole('listbox', { name: 'Sugestões' });
    expect(list.dataset.side).toBe('below');
    expect(list.style.top).toBe('194px');
    expect(list.style.bottom).toBe('');
  });

  it('SUG-06 SUG-07 #1179 mostra o balão Carregando acima do editor enquanto busca usuários e troca pela lista', async () => {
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
    expect(tip.style.bottom).toBe(window.innerHeight - 400 + 4 + 'px');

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

  it('SUG-13 #1179 o comentário mantém a lista de usuários abaixo do campo, sem balão', async () => {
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

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    const list = screen.getByRole('listbox', { name: 'Sugestões' });
    expect(field.parentElement!.contains(list)).toBe(true);
    expect(getComputedStyle(list).position).toBe('absolute');
    expect(getComputedStyle(list).top).toBe('calc(100% + 6.4px)');
  });
});
