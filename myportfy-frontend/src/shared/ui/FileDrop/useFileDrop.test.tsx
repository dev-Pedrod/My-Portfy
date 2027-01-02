import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { describe, expect, it, vi } from 'vitest';

import { theme } from '../styles/theme';
import { DropOverlay } from './index';
import { imageFilesFrom, useFileDrop } from './useFileDrop';

// O véu lê o tema vigente (#909) — no app ele sempre está sob o
// ThemeModeProvider, então o harness monta o ThemeProvider junto.
const Harness = ({ onFiles }: { onFiles: (files: File[]) => void }) => {
  const { dragging, handlers } = useFileDrop(onFiles);
  return (
    <ThemeProvider theme={theme}>
      <div data-testid="zona" {...handlers}>
        {dragging && <DropOverlay />}
      </div>
    </ThemeProvider>
  );
};

const imageFile = () => new File(['x'], 'foto.png', { type: 'image/png' });
const pdfFile = () => new File(['x'], 'doc.pdf', { type: 'application/pdf' });

const fileTransfer = (files: File[]) => ({
  types: ['Files'],
  files,
  dropEffect: 'none',
});

describe('useFileDrop (#638)', () => {
  it('soltar imagem entrega o arquivo e mostra o véu durante o arrasto', () => {
    const onFiles = vi.fn();
    render(<Harness onFiles={onFiles} />);
    const zona = screen.getByTestId('zona');
    const file = imageFile();

    fireEvent.dragEnter(zona, { dataTransfer: fileTransfer([file]) });
    expect(screen.getByText('Solte para anexar')).toBeInTheDocument();

    fireEvent.drop(zona, { dataTransfer: fileTransfer([file]) });
    expect(onFiles).toHaveBeenCalledWith([file]);
    expect(screen.queryByText('Solte para anexar')).not.toBeInTheDocument();
  });

  it('arquivo que não é imagem é ignorado no drop', () => {
    const onFiles = vi.fn();
    render(<Harness onFiles={onFiles} />);
    const zona = screen.getByTestId('zona');
    fireEvent.drop(zona, { dataTransfer: fileTransfer([pdfFile()]) });
    expect(onFiles).not.toHaveBeenCalled();
  });

  it('arrastar texto não mostra o véu nem dispara', () => {
    const onFiles = vi.fn();
    render(<Harness onFiles={onFiles} />);
    const zona = screen.getByTestId('zona');
    fireEvent.dragEnter(zona, {
      dataTransfer: { types: ['text/plain'], files: [], dropEffect: 'none' },
    });
    expect(screen.queryByText('Solte para anexar')).not.toBeInTheDocument();
  });

  it('colar imagem entrega o arquivo; colar texto não faz nada', () => {
    const onFiles = vi.fn();
    render(<Harness onFiles={onFiles} />);
    const zona = screen.getByTestId('zona');
    const file = imageFile();
    fireEvent.paste(zona, { clipboardData: { files: [file] } });
    expect(onFiles).toHaveBeenCalledWith([file]);

    onFiles.mockClear();
    fireEvent.paste(zona, { clipboardData: { files: [] } });
    expect(onFiles).not.toHaveBeenCalled();
  });

  it('imageFilesFrom filtra pelos formatos aceitos', () => {
    const data = {
      files: [imageFile(), pdfFile()],
    } as unknown as DataTransfer;
    expect(imageFilesFrom(data).map((file) => file.name)).toEqual(['foto.png']);
    expect(imageFilesFrom(null)).toEqual([]);
  });
});
