import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState, type ReactElement } from 'react';
import { ThemeProvider } from 'styled-components';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MentionTextarea } from './MentionTextarea';
import RichTextEditor from '../rich-text/RichTextEditor';
import { theme } from '../ui/styles/theme';

/**
 * #1187: a lista de @ dos comentários vai em portal para o body, abaixo
 * do campo, e abre acima só quando a lista inteira não cabe abaixo e há
 * mais espaço acima. O jsdom não faz layout: a caixa do campo e a altura
 * da lista são simuladas.
 */

const users = [
  { id: 'user-1', label: '@ana', sublabel: 'Ana', insert: '@ana ' },
  { id: 'user-2', label: '@bia', sublabel: 'Bia', insert: '@bia ' },
  { id: 'user-3', label: '@caio', sublabel: 'Caio', insert: '@caio ' },
];

function renderWithTheme(ui: ReactElement) {
  return render(<ThemeProvider theme={theme}>{ui}</ThemeProvider>);
}

function Comment({ label = 'Novo comentário' }: { label?: string }) {
  const [text, setText] = useState('');
  return (
    <MentionTextarea
      value={text}
      onValueChange={setText}
      providers={{ categories: [], fetchUsers: async () => users }}
      aria-label={label}
    />
  );
}

/** Caixa do Wrap do comentário (o pai do campo). */
let field = { left: 100, top: 300, bottom: 340, width: 400 };

function mockLayout(listHeight: number) {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    function (this: HTMLElement) {
      const isWrap =
        this.querySelector('[aria-label]') !== null &&
        this.getAttribute('aria-label') === null &&
        this.contains(
          this.ownerDocument.querySelector(
            '[aria-label="Novo comentário"], [aria-label="Responder comentário"], [aria-label="Editar comentário"]',
          ),
        );
      const rect = isWrap
        ? {
            left: field.left,
            right: field.left + field.width,
            top: field.top,
            bottom: field.bottom,
            width: field.width,
            height: field.bottom - field.top,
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
  Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
    configurable: true,
    get() {
      return (this as HTMLElement).getAttribute('role') === 'listbox'
        ? listHeight
        : 0;
    },
  });
}

async function openList(label = 'Novo comentário') {
  const campo = screen.getByRole('textbox', { name: label });
  campo.textContent = '@';
  const range = document.createRange();
  range.setStart(campo.firstChild!, 1);
  range.collapse(true);
  const selection = window.getSelection()!;
  selection.removeAllRanges();
  selection.addRange(range);
  fireEvent.input(campo);
  return {
    campo,
    list: await screen.findByRole('listbox', { name: 'Sugestões' }),
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  field = { left: 100, top: 300, bottom: 340, width: 400 };
  Object.defineProperty(window, 'innerHeight', {
    configurable: true,
    value: 768,
  });
});

describe('#1187 lista de @ dos comentários em portal', () => {
  it('CML-01 CML-10 #1187 a lista do comentário é renderizada em portal, fora do contêiner do campo', async () => {
    mockLayout(180);
    const { container } = renderWithTheme(<Comment />);
    const { list } = await openList();
    expect(list.parentElement).toBe(document.body);
    expect(container.contains(list)).toBe(false);
    expect(getComputedStyle(list).position).toBe('fixed');
    expect(getComputedStyle(list).zIndex).toBe('150');
  });

  it.each(['Novo comentário', 'Responder comentário', 'Editar comentário'])(
    'CML-01 CML-07 #1187 em %s, com espaço abaixo, a lista fica abaixo do campo com a largura e o recuo de antes',
    async (label) => {
      mockLayout(180);
      renderWithTheme(<Comment label={label} />);
      const { list } = await openList(label);
      expect(list.dataset.side).toBe('below');
      expect(list.style.top).toBe(field.bottom + 4 + 'px');
      expect(list.style.bottom).toBe('');
      expect(list.style.left).toBe(field.left + 4 + 'px');
      expect(list.style.width).toBe(field.width - 8 + 'px');
    },
  );

  it('CML-12 #1187 quando a lista inteira não cabe abaixo e há mais espaço acima, abre acima do campo', async () => {
    mockLayout(180);
    field = { left: 100, top: 680, bottom: 720, width: 400 };
    renderWithTheme(<Comment />);
    const { list } = await openList();
    expect(list.dataset.side).toBe('above');
    expect(list.style.bottom).toBe(window.innerHeight - field.top + 4 + 'px');
    expect(list.style.top).toBe('');
  });

  it('CML-07 CML-12 #1187 quando a lista é curta e cabe abaixo, continua abaixo mesmo perto do fim da tela', async () => {
    mockLayout(54);
    field = { left: 100, top: 640, bottom: 680, width: 400 };
    renderWithTheme(<Comment />);
    const { list } = await openList();
    expect(list.dataset.side).toBe('below');
    expect(list.style.top).toBe(field.bottom + 4 + 'px');
  });

  it('CML-12 #1187 quando não cabe abaixo nem há mais espaço acima, continua abaixo com a altura limitada', async () => {
    mockLayout(180);
    field = { left: 100, top: 40, bottom: 80, width: 400 };
    Object.defineProperty(window, 'innerHeight', {
      configurable: true,
      value: 200,
    });
    renderWithTheme(<Comment />);
    const { list } = await openList();
    // abaixo: 200 - 80 - 4 - 8 = 108 < 180; acima: 40 - 4 - 8 = 28, menor.
    expect(list.dataset.side).toBe('below');
    expect(list.style.top).toBe(field.bottom + 4 + 'px');
    expect(list.style.maxHeight).toBe('108px');
  });

  it('CML-06 #1187 a lista acompanha o campo quando a página rola', async () => {
    mockLayout(180);
    renderWithTheme(<Comment />);
    const { list } = await openList();
    expect(list.style.top).toBe('344px');
    field = { ...field, top: 200, bottom: 240 };
    act(() => {
      window.dispatchEvent(new Event('scroll'));
    });
    expect(list.dataset.side).toBe('below');
    expect(list.style.top).toBe('244px');
  });

  it('CML-04 #1187 escolher uma opção por clique ou toque insere a menção e mantém o foco no campo', async () => {
    mockLayout(180);
    renderWithTheme(<Comment />);
    const { campo } = await openList();
    campo.focus();
    const caretRange = document.createRange();
    caretRange.setStart(campo.firstChild!, 1);
    caretRange.collapse(true);
    window.getSelection()!.removeAllRanges();
    window.getSelection()!.addRange(caretRange);
    const option = screen.getByRole('option', { name: /@bia/ });
    const down = fireEvent.mouseDown(option);
    // preventDefault no mousedown impede o campo de perder o foco.
    expect(down).toBe(false);
    expect(campo.textContent).toBe('@bia ');
    expect(document.activeElement).toBe(campo);
    expect(screen.queryByRole('listbox', { name: 'Sugestões' })).toBeNull();
  });

  it('CML-05 #1187 setas, Enter, Tab e Esc continuam funcionando com a lista em portal', async () => {
    mockLayout(180);
    renderWithTheme(<Comment />);
    const { campo, list } = await openList();
    fireEvent.keyDown(campo, { key: 'ArrowDown' });
    const options = list.querySelectorAll('[role=option]');
    expect(options[1]).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(campo, { key: 'ArrowUp' });
    expect(options[0]).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(campo, { key: 'Tab' });
    expect(campo.textContent).toBe('@ana ');
    expect(screen.queryByRole('listbox', { name: 'Sugestões' })).toBeNull();

    const again = await openList();
    fireEvent.keyDown(again.campo, { key: 'Escape' });
    expect(screen.queryByRole('listbox', { name: 'Sugestões' })).toBeNull();
    expect(again.campo.textContent).toBe('@');
  });

  it('CML-05 #1187 Enter escolhe a opção ativa', async () => {
    mockLayout(180);
    renderWithTheme(<Comment />);
    const { campo } = await openList();
    fireEvent.keyDown(campo, { key: 'Enter' });
    expect(campo.textContent).toBe('@ana ');
  });

  it('CML-09 #1187 a lista em portal mantém role listbox, o rótulo Sugestões e aria-selected na opção ativa', async () => {
    mockLayout(180);
    renderWithTheme(<Comment />);
    const { list } = await openList();
    expect(list).toHaveAttribute('role', 'listbox');
    expect(list).toHaveAttribute('aria-label', 'Sugestões');
    expect(list.querySelectorAll('[role=option]')[0]).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('CML-08 #1187 a lista do composer continua acima da marcação, em portal', () => {
    const rect = {
      left: 150,
      right: 158,
      top: 440,
      bottom: 460,
      width: 8,
      height: 20,
      x: 150,
      y: 440,
      toJSON: () => ({}),
    } as DOMRect;
    Object.defineProperty(Range.prototype, 'getBoundingClientRect', {
      configurable: true,
      value: () => rect,
    });
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        const isWrap =
          this.contains(
            this.ownerDocument.querySelector('[aria-label="Conteúdo"]'),
          ) &&
          this !== this.ownerDocument.querySelector('[aria-label="Conteúdo"]');
        const box = isWrap
          ? {
              top: 400,
              bottom: 560,
              left: 20,
              right: 370,
              width: 350,
              height: 160,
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
      <RichTextEditor
        value=""
        onChange={() => {}}
        ariaLabel="Conteúdo"
        tags={{
          categories: [{ id: 1, name: 'Carreira' }],
          fetchUsers: async () => users,
        }}
      />,
    );
    const editor = screen.getByLabelText('Conteúdo');
    editor.innerHTML = '<p>#</p>';
    const node = editor.querySelector('p')!.firstChild!;
    const selection = window.getSelection()!;
    const range = document.createRange();
    range.setStart(node, 1);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
    fireEvent.input(editor);
    const list = screen.getByRole('listbox', { name: 'Sugestões' });
    expect(list.parentElement).toBe(document.body);
    expect(list.dataset.side).toBe('above');
  });
});
