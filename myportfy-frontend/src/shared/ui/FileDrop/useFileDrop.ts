import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent as ReactClipboardEvent,
  type DragEvent as ReactDragEvent,
} from 'react';

/** Formatos que os composers aceitam (os mesmos do seletor de arquivos). */
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

/** Arquivos de imagem de um DataTransfer/clipboard; o resto é ignorado. */
export function imageFilesFrom(data: DataTransfer | null): File[] {
  if (!data) return [];
  return Array.from(data.files ?? []).filter((file) =>
    IMAGE_TYPES.includes(file.type),
  );
}

function dragHasFiles(data: DataTransfer | null): boolean {
  return Boolean(data?.types?.includes('Files'));
}

/**
 * Enquanto montado, soltar um arquivo em qualquer ponto da janela
 * fora de um composer não navega o navegador para o arquivo
 * (preventDefault quando o arrasto carrega arquivos). Montar uma
 * vez por superfície (modal de publicação, detalhe do post).
 */
export function useWindowFileDropGuard() {
  useEffect(() => {
    const preventWindowDrop = (event: DragEvent) => {
      if (event.dataTransfer?.types?.includes('Files')) {
        event.preventDefault();
      }
    };
    window.addEventListener('dragover', preventWindowDrop);
    window.addEventListener('drop', preventWindowDrop);
    return () => {
      window.removeEventListener('dragover', preventWindowDrop);
      window.removeEventListener('drop', preventWindowDrop);
    };
  }, []);
}

/**
 * Arrastar, soltar e colar imagem num composer (#638). O drop e o
 * paste entregam os arquivos pelo MESMO caminho do seletor de
 * arquivos (quem chama decide validação, prévia e limites). Arrastar
 * texto ou link não dispara nada.
 */
export function useFileDrop(onFiles: (files: File[]) => void) {
  const [dragging, setDragging] = useState(false);
  const depth = useRef(0);
  const callback = useRef(onFiles);
  callback.current = onFiles;

  const handlers = {
    onDragEnter: (event: ReactDragEvent<HTMLElement>) => {
      if (!dragHasFiles(event.dataTransfer)) return;
      event.preventDefault();
      depth.current += 1;
      setDragging(true);
    },
    onDragOver: (event: ReactDragEvent<HTMLElement>) => {
      if (!dragHasFiles(event.dataTransfer)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
    },
    onDragLeave: (event: ReactDragEvent<HTMLElement>) => {
      if (!dragHasFiles(event.dataTransfer)) return;
      depth.current -= 1;
      if (depth.current <= 0) {
        depth.current = 0;
        setDragging(false);
      }
    },
    onDrop: (event: ReactDragEvent<HTMLElement>) => {
      if (!dragHasFiles(event.dataTransfer)) return;
      event.preventDefault();
      depth.current = 0;
      setDragging(false);
      const files = imageFilesFrom(event.dataTransfer);
      if (files.length > 0) callback.current(files);
    },
    onPaste: (event: ReactClipboardEvent<HTMLElement>) => {
      const files = imageFilesFrom(event.clipboardData);
      if (files.length > 0) {
        event.preventDefault();
        callback.current(files);
      }
    },
  };

  return { dragging, handlers };
}
