import { fireEvent, render, screen } from '@testing-library/react';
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
