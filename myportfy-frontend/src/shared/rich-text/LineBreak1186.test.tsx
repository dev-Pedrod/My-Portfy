import { fireEvent, render, screen } from '@testing-library/react';
import { useState, type ReactElement } from 'react';
import { ThemeProvider } from 'styled-components';
import { describe, expect, it, vi } from 'vitest';

import { MentionTextarea } from '../mentions/MentionTextarea';
import { theme } from '../ui/styles/theme';
import RichTextEditor from './RichTextEditor';

function renderWithTheme(ui: ReactElement) {
  return render(<ThemeProvider theme={theme}>{ui}</ThemeProvider>);
}

const categories = [
  { id: 1, name: 'Carreira' },
  { id: 2, name: 'Comunidade' },
];

function renderComposer(value = '') {
  renderWithTheme(
    <RichTextEditor
      value={value}
      onChange={vi.fn()}
      ariaLabel="Conteúdo"
      tags={{
        categories,
        fetchUsers: async () => [
          { id: 'user-1', label: '@ana', sublabel: 'Ana', insert: '@ana ' },
        ],
      }}
    />,
  );
  return screen.getByLabelText('Conteúdo');
}

/** Coloca o conteúdo no editor e o cursor no fim do último nó com o texto. */
function setContent(editor: HTMLElement, html: string, caretText: string) {
  editor.innerHTML = html;
  const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode() as Text | null;
  let target: Text | null = null;
  while (node) {
    if ((node.textContent ?? '').endsWith(caretText)) target = node;
    node = walker.nextNode() as Text | null;
  }
  const selection = window.getSelection()!;
  const range = document.createRange();
  range.setStart(target!, target!.length);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
  fireEvent.input(editor);
}

function CommentField() {
  const [text, setText] = useState('');
  return (
    <ThemeProvider theme={theme}>
      <MentionTextarea
        value={text}
        onValueChange={setText}
        providers={{
          categories: [],
          fetchUsers: async () => [
            { id: 'user-1', label: '@ana', sublabel: 'Ana', insert: '@ana ' },
          ],
        }}
        aria-label="Novo comentário"
      />
    </ThemeProvider>
  );
}

function typeInComment(campo: HTMLElement, text: string) {
  campo.textContent = text;
  const range = document.createRange();
  range.setStart(campo.firstChild!, text.length);
  range.collapse(true);
  const selection = window.getSelection()!;
  selection.removeAllRanges();
  selection.addRange(range);
  fireEvent.input(campo);
}

const list = () => screen.queryByRole('listbox', { name: 'Sugestões' });

/** Quebras de linha do editor: blocos depois do primeiro e <br>. */
function lineBreaks(editor: HTMLElement) {
  return editor.querySelectorAll('div, p, br').length;
}

describe('#1186 quebra de linha nas sugestões do composer', () => {
  it('BRK-01 BRK-02 BRK-03 #1186 escolher a categoria com o # sozinho no início da linha nova mantém a quebra e o chip nessa linha', () => {
    for (const html of ['Linha um <div>#</div>', 'Linha um <br>#']) {
      const { unmount } = renderWithTheme(
        <RichTextEditor
          value=""
          onChange={vi.fn()}
          ariaLabel="Conteúdo"
          tags={{ categories }}
        />,
      );
      const editor = screen.getByLabelText('Conteúdo');
      setContent(editor, html, '#');
      expect(list()).toBeInTheDocument();
      const breaksBefore = lineBreaks(editor);
      fireEvent.keyDown(editor, { key: 'ArrowDown' });
      fireEvent.keyDown(editor, { key: 'Enter' });
      const chip = editor.querySelector('.tag-chip')!;
      expect(chip.textContent).toBe('#Comunidade');
      expect(lineBreaks(editor)).toBe(breaksBefore);
      // O chip fica depois da quebra, na linha nova.
      const before = document.createRange();
      before.setStart(editor, 0);
      before.setEndBefore(chip);
      const holder = document.createElement('div');
      holder.append(before.cloneContents());
      expect(holder.querySelectorAll('div, p, br').length).toBeGreaterThan(0);
      expect(holder.textContent).toBe('Linha um ');
      unmount();
    }
  });

  it('BRK-03 #1186 escolher com Tab ou clique com o # no início da linha nova mantém a quebra', () => {
    for (const how of ['Tab', 'click']) {
      const { unmount } = renderWithTheme(
        <RichTextEditor
          value=""
          onChange={vi.fn()}
          ariaLabel="Conteúdo"
          tags={{ categories }}
        />,
      );
      const editor = screen.getByLabelText('Conteúdo');
      setContent(editor, 'Linha um <div>#</div>', '#');
      if (how === 'Tab') {
        fireEvent.keyDown(editor, { key: 'Tab' });
      } else {
        fireEvent.mouseDown(screen.getByRole('option', { name: /#Carreira/ }));
      }
      expect(editor.innerHTML).toMatch(/<div><span class="tag-chip"/);
      unmount();
    }
  });

  it('BRK-04 #1186 na edição, escolher a categoria no início da linha nova mantém a quebra', () => {
    const editor = renderComposer(
      'rich:v1:<p>Post temporário para conferir a edição.</p>',
    );
    setContent(
      editor,
      '<p>Post temporário para conferir a edição.</p><p>#</p>',
      '#',
    );
    expect(list()).toBeInTheDocument();
    fireEvent.keyDown(editor, { key: 'Enter' });
    expect(editor.querySelectorAll('p').length).toBe(2);
    expect(editor.querySelectorAll('p')[1].querySelector('.tag-chip')).not.toBe(
      null,
    );
  });

  it('BRK-10 #1186 com a lista aberta, Enter e Tab escolhem a opção', () => {
    for (const key of ['Enter', 'Tab']) {
      const { unmount } = renderWithTheme(
        <RichTextEditor
          value=""
          onChange={vi.fn()}
          ariaLabel="Conteúdo"
          tags={{ categories }}
        />,
      );
      const editor = screen.getByLabelText('Conteúdo');
      setContent(editor, 'Olá pessoal #', '#');
      expect(list()).toBeInTheDocument();
      const event = fireEvent.keyDown(editor, { key });
      expect(event).toBe(false);
      expect(editor.querySelector('.tag-chip')?.textContent).toBe('#Carreira');
      unmount();
    }
  });

  it('BRK-11 #1186 com a lista aberta, Shift+Enter fecha a lista, mantém o # e deixa o editor quebrar a linha', () => {
    const editor = renderComposer();
    setContent(editor, 'Olá pessoal #', '#');
    expect(list()).toBeInTheDocument();
    const notPrevented = fireEvent.keyDown(editor, {
      key: 'Enter',
      shiftKey: true,
    });
    expect(notPrevented).toBe(true);
    expect(list()).not.toBeInTheDocument();
    expect(editor.textContent).toBe('Olá pessoal #');
    expect(editor.querySelector('.tag-chip')).toBeNull();
  });

  it('BRK-05 #1186 # e @ no início de uma linha nova abrem a lista sem espaço no fim da linha anterior', async () => {
    const editor = renderComposer();
    for (const html of ['Linha um<div>#</div>', 'Linha um<br>#']) {
      setContent(editor, html, '#');
      expect(list()).toBeInTheDocument();
    }
    setContent(editor, 'Linha um<div>@</div>', '@');
    expect(
      await screen.findByRole('listbox', { name: 'Sugestões' }),
    ).toBeInTheDocument();
  });

  it('BRK-06 BRK-07 #1186 a lista continua abrindo depois de espaço e não abre no meio de uma palavra', () => {
    const editor = renderComposer();
    setContent(editor, 'Linha um <div>#</div>', '#');
    expect(list()).toBeInTheDocument();
    setContent(editor, '<p>#</p>', '#');
    expect(list()).toBeInTheDocument();
    setContent(editor, 'Linha um<div>a#</div>', '#');
    expect(list()).not.toBeInTheDocument();
  });

  it('BRK-08 #1186 escolher a opção aberta pelo # no início da linha nova troca só a marcação', () => {
    const editor = renderComposer();
    setContent(editor, 'Linha um<div>#co</div>', 'o');
    expect(list()).toBeInTheDocument();
    fireEvent.keyDown(editor, { key: 'ArrowDown' });
    fireEvent.keyDown(editor, { key: 'Enter' });
    expect(editor.textContent?.replace(/\u00a0/g, ' ')).toBe(
      'Linha um#Comunidade ',
    );
    expect(editor.querySelector('div .tag-chip')?.textContent).toBe(
      '#Comunidade',
    );
    expect(editor.firstChild?.textContent).toBe('Linha um');
  });

  it('BRK-14 #1186 a categoria e a menção no editor ficam só com as letras verdes, sem fundo, padding ou raio', () => {
    const editor = renderComposer();
    setContent(editor, 'Olá #', '#');
    fireEvent.keyDown(editor, { key: 'Enter' });
    const chip = editor.querySelector('.tag-chip')!;
    const style = getComputedStyle(chip);
    expect(['transparent', 'rgba(0, 0, 0, 0)']).toContain(
      style.backgroundColor,
    );
    expect(['', '0px']).toContain(style.paddingLeft);
    expect(['', '0px']).toContain(style.borderRadius);
    expect(style.color).toBe('rgb(14, 122, 79)');
  });

  it('BRK-15 #1186 o espaço depois da opção escolhida não some: é inserido como espaço fixo, como o navegador faz ao digitar', () => {
    const editor = renderComposer();
    setContent(editor, 'Olá pessoal #', '#');
    fireEvent.keyDown(editor, { key: 'Enter' });
    const chip = editor.querySelector('.tag-chip')!;
    const texts: string[] = [];
    for (let n = chip.nextSibling; n; n = n.nextSibling)
      texts.push(n.textContent ?? '');
    console.log('after chip', JSON.stringify(texts), editor.innerHTML);
    expect(texts.join('')).toBe('\u00a0');
  });
});

describe('#1186 Shift+Enter nos comentários', () => {
  it('BRK-11 #1186 no comentário, com a lista aberta, Shift+Enter fecha a lista e deixa o campo quebrar a linha', async () => {
    render(<CommentField />);
    const campo = screen.getByLabelText('Novo comentário');
    typeInComment(campo, 'ola @an');
    expect(
      await screen.findByRole('listbox', { name: 'Sugestões' }),
    ).toBeInTheDocument();
    const notPrevented = fireEvent.keyDown(campo, {
      key: 'Enter',
      shiftKey: true,
    });
    expect(notPrevented).toBe(true);
    expect(list()).not.toBeInTheDocument();
    expect(campo.textContent).toBe('ola @an');
  });

  it('BRK-10 #1186 no comentário, Enter com a lista aberta continua escolhendo a opção', async () => {
    render(<CommentField />);
    const campo = screen.getByLabelText('Novo comentário');
    typeInComment(campo, 'ola @an');
    await screen.findByRole('listbox', { name: 'Sugestões' });
    fireEvent.keyDown(campo, { key: 'Enter' });
    expect(campo.textContent).toBe('ola @ana ');
  });
});
