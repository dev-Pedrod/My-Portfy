import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { ThemeProvider } from 'styled-components';
import { describe, expect, it, vi } from 'vitest';

import { theme } from '../ui/styles/theme';
import RichTextEditor from './RichTextEditor';

/** Os estilos do editor leem o tema (#872): renderizar com o provider. */
function renderWithTheme(ui: ReactElement) {
  return render(<ThemeProvider theme={theme}>{ui}</ThemeProvider>);
}

function typeInEditor(editor: HTMLElement, text: string) {
  editor.innerHTML = `<p>${text}</p>`;
  const node = editor.querySelector('p')!.firstChild!;
  const selection = window.getSelection()!;
  const range = document.createRange();
  range.setStart(node, text.length);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
  fireEvent.input(editor);
}

describe('RichTextEditor autocomplete', () => {
  it('sem botão de link; URL fechada com espaço vira link sozinha', () => {
    const onChange = vi.fn();
    renderWithTheme(
      <RichTextEditor value="" onChange={onChange} ariaLabel="Conteúdo" />,
    );
    expect(
      screen.queryByRole('button', { name: 'Adicionar link' }),
    ).not.toBeInTheDocument();
    const editor = screen.getByRole('textbox', { name: 'Conteúdo' });
    typeInEditor(editor, 'veja https://example.com/pagina ');
    const anchor = editor.querySelector('a');
    expect(anchor?.getAttribute('href')).toBe('https://example.com/pagina');
    expect(onChange.mock.calls.at(-1)?.[0]).toContain(
      'href="https://example.com/pagina"',
    );
  });

  // Regressão da #183 — coberto por este teste (auditoria #734).
  it('mostra sugestões ao digitar # e insere chip ao escolher', () => {
    const onChange = vi.fn();
    renderWithTheme(
      <RichTextEditor
        value=""
        onChange={onChange}
        ariaLabel="Conteúdo"
        tags={{
          categories: [
            { id: 1, name: 'Geral' },
            { id: 2, name: 'Tecnologia' },
          ],
        }}
      />,
    );
    const editor = screen.getByRole('textbox', { name: 'Conteúdo' });
    typeInEditor(editor, 'ola #Tec');

    const option = screen.getByRole('option', { name: /#Tecnologia/ });
    fireEvent.mouseDown(option);

    expect(editor.querySelector('.tag-chip')?.textContent).toBe('#Tecnologia');
    expect(onChange).toHaveBeenLastCalledWith(
      expect.stringContaining('#Tecnologia'),
    );
    // Chip é só visual: não vaza span para o valor salvo.
    expect(onChange.mock.calls.at(-1)?.[0]).not.toContain('tag-chip');
  });

  it('mostra sugestões ao digitar @ e insere menção destacada', async () => {
    const onChange = vi.fn();
    renderWithTheme(
      <RichTextEditor
        value=""
        onChange={onChange}
        ariaLabel="Conteúdo"
        tags={{
          categories: [],
          fetchUsers: async () => [
            {
              id: 'user-1',
              label: '@dev-pedrod',
              sublabel: 'João Pedro',
              insert: '@dev-pedrod ',
            },
          ],
        }}
      />,
    );
    const editor = screen.getByRole('textbox', { name: 'Conteúdo' });
    typeInEditor(editor, 'oi @dev');

    const option = await screen.findByRole('option', {
      name: /@dev-pedrod/,
    });
    fireEvent.keyDown(editor, { key: 'Enter' });
    expect(option).toBeTruthy();
    expect(editor.querySelector('.tag-chip')?.textContent).toBe('@dev-pedrod');
  });

  // Regressão da #185 — coberto por este teste (auditoria #734).
  it('busca menção só depois de parar de digitar (debounce 300ms)', async () => {
    vi.useFakeTimers();
    try {
      const fetchUsers = vi.fn(async (query: string) => [
        {
          id: 'user-9',
          label: `@${query}ilia`,
          sublabel: 'Cecília',
          insert: `@${query}ilia `,
        },
      ]);
      renderWithTheme(
        <RichTextEditor
          value=""
          onChange={() => {}}
          ariaLabel="Conteúdo"
          tags={{ categories: [], fetchUsers }}
        />,
      );
      const editor = screen.getByRole('textbox', { name: 'Conteúdo' });
      typeInEditor(editor, 'oi @C');
      typeInEditor(editor, 'oi @Ce');
      typeInEditor(editor, 'oi @Cec');
      // Nenhuma busca por tecla: só agenda.
      expect(fetchUsers).not.toHaveBeenCalled();
      await act(async () => {
        vi.advanceTimersByTime(299);
      });
      expect(fetchUsers).not.toHaveBeenCalled();
      await act(async () => {
        vi.advanceTimersByTime(1);
      });
      expect(fetchUsers).toHaveBeenCalledTimes(1);
      expect(fetchUsers).toHaveBeenCalledWith('Cec');
      expect(screen.getByRole('option', { name: /@Cecilia/ })).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('hashtag conhecida e menção digitadas por extenso viram chip', () => {
    const onChange = vi.fn();
    renderWithTheme(
      <RichTextEditor
        value=""
        onChange={onChange}
        ariaLabel="Conteúdo"
        tags={{ categories: [{ id: 1, name: 'Geral' }] }}
      />,
    );
    const editor = screen.getByRole('textbox', { name: 'Conteúdo' });
    typeInEditor(editor, 'Carro #Geral ');
    expect(editor.querySelector('.tag-chip')?.textContent).toBe('#Geral');
    typeInEditor(editor, 'Carro #Geral @cecilia ');
    const chips = [...editor.querySelectorAll('.tag-chip')].map(
      (chip) => chip.textContent,
    );
    expect(chips).toContain('@cecilia');
    expect(onChange.mock.calls.at(-1)?.[0]).not.toContain('tag-chip');
  });

  it('destaca hashtag conhecida ao abrir texto salvo', () => {
    renderWithTheme(
      <RichTextEditor
        value="rich:v1:<p>#Tecnologia e @dev-pedrod</p>"
        onChange={() => {}}
        ariaLabel="Conteúdo"
        tags={{ categories: [{ id: 2, name: 'Tecnologia' }] }}
      />,
    );
    const editor = screen.getByRole('textbox', { name: 'Conteúdo' });
    const chips = [...editor.querySelectorAll('.tag-chip')].map(
      (chip) => chip.textContent,
    );
    expect(chips).toEqual(['#Tecnologia', '@dev-pedrod']);
  });
});

describe('RichTextEditor colar texto plano com URL', () => {
  /** Captura o HTML que o onPaste manda inserir (jsdom não tem execCommand). */
  function pastePlainText(editor: HTMLElement, text: string): string {
    let inserted = '';
    document.execCommand = ((
      _command: string,
      _showUI: boolean,
      value?: string,
    ) => {
      inserted = value ?? '';
      return true;
    }) as typeof document.execCommand;
    fireEvent.paste(editor, {
      clipboardData: {
        getData: (type: string) => (type === 'text/plain' ? text : ''),
      },
    });
    return inserted;
  }

  function pastedAnchor(html: string): HTMLAnchorElement | null {
    return new DOMParser()
      .parseFromString(html, 'text/html')
      .querySelector('a');
  }

  it('URL comum colada vira link com href limpo', () => {
    renderWithTheme(
      <RichTextEditor value="" onChange={() => {}} ariaLabel="Conteúdo" />,
    );
    const editor = screen.getByRole('textbox', { name: 'Conteúdo' });
    const anchor = pastedAnchor(
      pastePlainText(editor, 'veja https://example.com/pagina'),
    );
    expect(anchor?.getAttribute('href')).toBe('https://example.com/pagina');
    // A whitelist do sanitizador deixa a âncora só com href/target/rel.
    expect(anchor?.getAttributeNames().sort()).toEqual([
      'href',
      'rel',
      'target',
    ]);
  });

  // Regressão da #378 — coberto por este teste (auditoria #734).
  it('URL com aspas não injeta atributo na âncora inserida', () => {
    renderWithTheme(
      <RichTextEditor value="" onChange={() => {}} ariaLabel="Conteúdo" />,
    );
    const editor = screen.getByRole('textbox', { name: 'Conteúdo' });
    const anchor = pastedAnchor(
      pastePlainText(
        editor,
        'veja https://example.com/x"onclick="alert(1) e https://a.com/y\'style=\'color:red',
      ),
    );
    expect(anchor).not.toBeNull();
    for (const name of anchor?.getAttributeNames() ?? []) {
      expect(['href', 'rel', 'target']).toContain(name);
    }
    expect(anchor?.getAttribute('onclick')).toBeNull();
    expect(anchor?.getAttribute('style')).toBeNull();
  });
});
