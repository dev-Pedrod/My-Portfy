import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { ThemeProvider } from 'styled-components';
import { describe, expect, it, vi } from 'vitest';

import { theme } from '../ui/styles/theme';
import { MentionTextarea } from './MentionTextarea';

/** Os estilos do campo leem o tema: renderizar com o provider. */
function renderField(onPasteFiles?: (files: File[]) => void) {
  const onValueChange = vi.fn();
  render(
    <ThemeProvider theme={theme}>
      <MentionTextarea
        value=""
        onValueChange={onValueChange}
        providers={{ categories: [] }}
        aria-label="Novo comentário"
        onPasteFiles={onPasteFiles}
      />
    </ThemeProvider>,
  );
  return { campo: screen.getByLabelText('Novo comentário'), onValueChange };
}

describe('MentionTextarea fonte do campo (#1203)', () => {
  it('o campo editável tem 16px (1.6rem), o limiar que desliga o zoom automático do Safari iOS ao focar', () => {
    const { campo } = renderField();
    // A base global do app é 62.5% (1rem = 10px), então 1.6rem é
    // 16px na tela; o jsdom usa a base padrão de 16px, por isso a
    // comparação é contra 1.6rem da raiz do documento de teste.
    const rootPx = parseFloat(
      getComputedStyle(document.documentElement).fontSize,
    );
    expect(parseFloat(getComputedStyle(campo).fontSize)).toBeCloseTo(
      1.6 * rootPx,
    );
  });
});

describe('MentionTextarea inserção com arquivo (#968)', () => {
  it('arquivo da inserção vai para o callback de anexo e não entra como texto', () => {
    const onPasteFiles = vi.fn();
    const { campo, onValueChange } = renderField(onPasteFiles);
    const gif = new File(['GIF89a'], 'animado.gif', { type: 'image/gif' });
    fireEvent.paste(campo, { clipboardData: { files: [gif] } });
    expect(onPasteFiles).toHaveBeenCalledTimes(1);
    expect(onPasteFiles).toHaveBeenCalledWith([gif]);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('arquivo consumido no campo não sobe para o contêiner anexar de novo', () => {
    const onPasteFiles = vi.fn();
    const onContainerPaste = vi.fn();
    render(
      <ThemeProvider theme={theme}>
        <div onPaste={onContainerPaste}>
          <MentionTextarea
            value=""
            onValueChange={() => {}}
            providers={{ categories: [] }}
            aria-label="Novo comentário"
            onPasteFiles={onPasteFiles}
          />
        </div>
      </ThemeProvider>,
    );
    const campo = screen.getByLabelText('Novo comentário');
    const png = new File(['x'], 'foto.png', { type: 'image/png' });
    fireEvent.paste(campo, { clipboardData: { files: [png] } });
    expect(onPasteFiles).toHaveBeenCalledWith([png]);
    expect(onContainerPaste).not.toHaveBeenCalled();
  });

  it('colar só texto não chama o callback', () => {
    const onPasteFiles = vi.fn();
    const { campo } = renderField(onPasteFiles);
    fireEvent.paste(campo, { clipboardData: { files: [] } });
    expect(onPasteFiles).not.toHaveBeenCalled();
  });

  it('sem o callback, colar arquivo não muda o campo', () => {
    const { campo, onValueChange } = renderField(undefined);
    const png = new File(['x'], 'foto.png', { type: 'image/png' });
    fireEvent.paste(campo, { clipboardData: { files: [png] } });
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

/**
 * Digita no campo como o navegador faria: põe o texto no DOM,
 * cursor no fim e dispara o input (jsdom não edita sozinho).
 */
function typeInField(campo: HTMLElement, text: string) {
  campo.textContent = text;
  const node = campo.firstChild;
  if (node) {
    const selection = window.getSelection();
    const range = document.createRange();
    range.setStart(node, text.length);
    range.collapse(true);
    selection?.removeAllRanges();
    selection?.addRange(range);
  }
  fireEvent.input(campo);
}

/**
 * beforeinput com DataTransfer, do jeito que o teclado do celular
 * entrega o GIF (#968): InputEvent real despachado no campo (o
 * fireEvent não tem atalho para beforeinput).
 */
function keyboardFileInput(campo: HTMLElement, file: File) {
  const event = new window.InputEvent('beforeinput', {
    bubbles: true,
    cancelable: true,
    inputType: 'insertFromPaste',
  });
  Object.defineProperty(event, 'dataTransfer', {
    value: { files: [file] },
  });
  fireEvent(campo, event);
}

describe('MentionTextarea contenteditable (#968)', () => {
  it('é um textbox editável, não um textarea', () => {
    const { campo } = renderField();
    expect(campo.tagName).not.toBe('TEXTAREA');
    expect(campo.getAttribute('contenteditable')).toBe('true');
    expect(campo.getAttribute('role')).toBe('textbox');
    expect(campo.getAttribute('aria-multiline')).toBe('true');
  });

  // Regressão da #968: no Chrome do Android o GIF do teclado chega
  // como beforeinput com DataTransfer; num <textarea> ele nem era
  // oferecido. O arquivo vai para o anexo e nada entra como texto.
  it('GIF do teclado (beforeinput com arquivo) vai para o anexo e não entra como texto', () => {
    const onPasteFiles = vi.fn();
    const { campo, onValueChange } = renderField(onPasteFiles);
    const gif = new File(['GIF89a'], 'animado.gif', { type: 'image/gif' });
    keyboardFileInput(campo, gif);
    expect(onPasteFiles).toHaveBeenCalledTimes(1);
    expect(onPasteFiles).toHaveBeenCalledWith([gif]);
    expect(onValueChange).not.toHaveBeenCalled();
    expect(campo.textContent).toBe('');
  });

  it('a mesma inserção por beforeinput e paste anexa uma vez só', () => {
    const onPasteFiles = vi.fn();
    const { campo } = renderField(onPasteFiles);
    const gif = new File(['GIF89a'], 'animado.gif', { type: 'image/gif' });
    keyboardFileInput(campo, gif);
    fireEvent.paste(campo, { clipboardData: { files: [gif] } });
    expect(onPasteFiles).toHaveBeenCalledTimes(1);
  });

  it('beforeinput com arquivo sem o callback não muda o campo', () => {
    const { campo, onValueChange } = renderField(undefined);
    const png = new File(['x'], 'foto.png', { type: 'image/png' });
    keyboardFileInput(campo, png);
    expect(onValueChange).not.toHaveBeenCalled();
    expect(campo.textContent).toBe('');
  });

  it('placeholder aparece com o campo vazio e some com texto', () => {
    const onValueChange = vi.fn();
    const { rerender } = render(
      <ThemeProvider theme={theme}>
        <MentionTextarea
          value=""
          onValueChange={onValueChange}
          providers={{ categories: [] }}
          aria-label="Novo comentário"
          placeholder="Escreva um comentário..."
        />
      </ThemeProvider>,
    );
    const campo = screen.getByLabelText('Novo comentário');
    expect(campo.getAttribute('data-placeholder')).toBe(
      'Escreva um comentário...',
    );
    expect(campo.getAttribute('data-empty')).toBe('true');
    rerender(
      <ThemeProvider theme={theme}>
        <MentionTextarea
          value="oi"
          onValueChange={onValueChange}
          providers={{ categories: [] }}
          aria-label="Novo comentário"
          placeholder="Escreva um comentário..."
        />
      </ThemeProvider>,
    );
    expect(campo.getAttribute('data-empty')).toBe('false');
    expect(campo.textContent).toBe('oi');
  });

  it('valor externo entra no campo, com quebra de linha virando <br>', () => {
    const onValueChange = vi.fn();
    const { rerender } = render(
      <ThemeProvider theme={theme}>
        <MentionTextarea
          value="rascunho salvo"
          onValueChange={onValueChange}
          providers={{ categories: [] }}
          aria-label="Editar comentário"
        />
      </ThemeProvider>,
    );
    const campo = screen.getByLabelText('Editar comentário');
    expect(campo.textContent).toBe('rascunho salvo');
    rerender(
      <ThemeProvider theme={theme}>
        <MentionTextarea
          value={'linha um\nlinha dois'}
          onValueChange={onValueChange}
          providers={{ categories: [] }}
          aria-label="Editar comentário"
        />
      </ThemeProvider>,
    );
    expect(campo.querySelector('br')).not.toBeNull();
    expect(campo.textContent).toBe('linha umlinha dois');
  });

  /** Campo controlado de verdade: o valor volta pela prop. */
  function ControlledField({
    onValueChange,
    categories = [],
    maxLength,
  }: {
    onValueChange: (value: string) => void;
    categories?: { id: number; name: string }[];
    maxLength?: number;
  }) {
    const [text, setText] = useState('');
    return (
      <ThemeProvider theme={theme}>
        <MentionTextarea
          value={text}
          onValueChange={(next) => {
            setText(next);
            onValueChange(next);
          }}
          providers={{ categories }}
          aria-label="Novo comentário"
          maxLength={maxLength}
        />
      </ThemeProvider>
    );
  }

  it('digitar sincroniza o valor e o teto de caracteres trava no último válido', () => {
    const onValueChange = vi.fn();
    render(<ControlledField onValueChange={onValueChange} maxLength={5} />);
    const campo = screen.getByLabelText('Novo comentário');
    typeInField(campo, '12345');
    expect(onValueChange).toHaveBeenCalledWith('12345');
    onValueChange.mockClear();
    typeInField(campo, '123456');
    // Passou do teto: nada emite e o campo volta ao último válido.
    expect(onValueChange).not.toHaveBeenCalled();
    expect(campo.textContent).toBe('12345');
  });

  it('sugestão de #categoria abre ao digitar e o clique insere o texto', () => {
    const onValueChange = vi.fn();
    render(
      <ControlledField
        onValueChange={onValueChange}
        categories={[
          { id: 1, name: 'Geral' },
          { id: 2, name: 'Tecnologia' },
        ]}
      />,
    );
    const campo = screen.getByLabelText('Novo comentário');
    typeInField(campo, 'ola #Tec');
    const option = screen.getByRole('option', { name: /#Tecnologia/ });
    fireEvent.mouseDown(option);
    expect(onValueChange).toHaveBeenCalledWith('ola #Tecnologia ');
    expect(campo.textContent).toBe('ola #Tecnologia ');
  });

  it('Enter com a sugestão aberta escolhe o item ativo', () => {
    const onValueChange = vi.fn();
    render(
      <ControlledField
        onValueChange={onValueChange}
        categories={[{ id: 2, name: 'Tecnologia' }]}
      />,
    );
    const campo = screen.getByLabelText('Novo comentário');
    typeInField(campo, 'ola #Tec');
    expect(screen.getByRole('option', { name: /#Tecnologia/ })).toBeTruthy();
    fireEvent.keyDown(campo, { key: 'Enter' });
    expect(onValueChange).toHaveBeenCalledWith('ola #Tecnologia ');
  });

  it('colar texto insere texto puro, ignorando o HTML que acompanha', () => {
    let inserted = '';
    document.execCommand = ((
      _command: string,
      _showUI: boolean,
      value?: string,
    ) => {
      inserted = value ?? '';
      return true;
    }) as typeof document.execCommand;
    const { campo } = renderField(vi.fn());
    fireEvent.paste(campo, {
      clipboardData: {
        files: [],
        getData: (type: string) =>
          type === 'text/plain' ? 'texto colado' : '<b>texto colado</b>',
      },
    });
    expect(inserted).toBe('texto colado');
  });

  it('campo controlado: digitar e receber o valor de volta mantém o texto', () => {
    function Harness() {
      const [text, setText] = useState('');
      return (
        <ThemeProvider theme={theme}>
          <MentionTextarea
            value={text}
            onValueChange={setText}
            providers={{ categories: [] }}
            aria-label="Novo comentário"
          />
        </ThemeProvider>
      );
    }
    render(<Harness />);
    const campo = screen.getByLabelText('Novo comentário');
    typeInField(campo, 'comentário novo');
    expect(campo.textContent).toBe('comentário novo');
  });
});
