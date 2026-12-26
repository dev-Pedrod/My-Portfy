import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { useDialogFocus } from '../../../shared/ui/useDialogFocus';
import {
  FaCheck,
  FaEraser,
  FaRedoAlt,
  FaTimes,
  FaUndoAlt,
  FaUpload,
} from 'react-icons/fa';

import { removeBackground } from '../../../shared/lib/background-removal';
import type { PhotoShape } from '../photo';
import PhotoControls from './PhotoEditor/PhotoControls';
import PhotoStage from './PhotoEditor/PhotoStage';
import {
  Actions,
  Backdrop,
  ErrorText,
  Panel,
  Primary,
} from './PhotoEditor/styles';

/**
 * Editor de foto do hero, carregado sob demanda (code splitting):
 * recorte com arrastar/zoom, girar, forma da máscara e remoção de
 * fundo — tudo no navegador, exportando WebP em tamanho de exibição
 * retina. O servidor só hospeda o arquivo final.
 */
type PhotoEditorProps = {
  photoUrl: string;
  shape: PhotoShape;
  onShapeChange: (shape: PhotoShape) => void;
  onApply: (file: File) => Promise<void>;
  onClose: () => void;
};

const EXPORT_WIDTH = 1600;
const EXPORT_HEIGHT = 1200;

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () =>
      reject(new Error('Não foi possível abrir a foto atual para editar.'));
    image.src = src;
  });

export default function PhotoEditor({
  photoUrl,
  shape,
  onShapeChange,
  onApply,
  onClose,
}: PhotoEditorProps) {
  const [source, setSource] = useState<HTMLCanvasElement | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [tolerance, setTolerance] = useState(32);
  const [backgroundRemoved, setBackgroundRemoved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(
    null,
  );
  const fileRef = useRef<HTMLInputElement>(null);
  const dialogRef = useDialogFocus<HTMLDivElement>(onClose);

  const adoptImage = async (src: string) => {
    const image = await loadImage(src);
    const scale = Math.min(
      1,
      2048 / Math.max(image.naturalWidth, image.naturalHeight),
    );
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas indisponível neste navegador.');
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    setSource(canvas);
    setPreview(canvas.toDataURL('image/webp', 0.92));
    setBackgroundRemoved(false);
    setZoom(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
  };

  useEffect(() => {
    let cancelled = false;
    adoptImage(photoUrl).catch((caught: unknown) => {
      if (!cancelled) {
        setError(
          caught instanceof Error
            ? caught.message
            : 'Não foi possível abrir a foto atual para editar.',
        );
      }
    });
    return () => {
      cancelled = true;
    };
    // Só a foto inicial: trocas dentro do editor são locais.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photoUrl]);

  const handleRemoveBackground = () => {
    if (!source) return;
    const canvas = document.createElement('canvas');
    canvas.width = source.width;
    canvas.height = source.height;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.drawImage(source, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    const removed = removeBackground(pixels, tolerance);
    if (removed === 0) {
      setError(
        'Não encontrei fundo para remover. Aumente a tolerância ou use foto com fundo mais uniforme.',
      );
      return;
    }
    context.putImageData(pixels, 0, 0);
    setSource(canvas);
    setPreview(canvas.toDataURL('image/png'));
    setBackgroundRemoved(true);
    setError(null);
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    try {
      await adoptImage(url);
      setError(null);
    } catch {
      setError('Arquivo inválido. Use PNG, JPG ou WebP.');
    } finally {
      URL.revokeObjectURL(url);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleApply = async () => {
    if (!source || busy) return;
    setBusy(true);
    setError(null);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = EXPORT_WIDTH;
      canvas.height = EXPORT_HEIGHT;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas indisponível neste navegador.');
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';
      // Cobrir o quadro 4:3 (recorte), com zoom/arrastar/girar do preview.
      const cover =
        Math.max(EXPORT_WIDTH / source.width, EXPORT_HEIGHT / source.height) *
        zoom;
      context.translate(
        EXPORT_WIDTH / 2 + offset.x * EXPORT_WIDTH,
        EXPORT_HEIGHT / 2 + offset.y * EXPORT_HEIGHT,
      );
      context.rotate((rotation * Math.PI) / 180);
      context.scale(cover, cover);
      context.drawImage(source, -source.width / 2, -source.height / 2);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/webp', 0.92),
      );
      if (!blob) throw new Error('Não foi possível exportar a foto editada.');
      await onApply(
        new File([blob], 'foto-portfolio.webp', { type: 'image/webp' }),
      );
      onClose();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Não foi possível aplicar a edição.',
      );
    } finally {
      setBusy(false);
    }
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    drag.current = {
      x: event.clientX,
      y: event.clientY,
      ox: offset.x,
      oy: offset.y,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    const rect = event.currentTarget.getBoundingClientRect();
    setOffset({
      x: drag.current.ox + (event.clientX - drag.current.x) / rect.width,
      y: drag.current.oy + (event.clientY - drag.current.y) / rect.height,
    });
  };

  return (
    <Backdrop
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Editar foto"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <Panel>
        <header>
          <h2>Editar foto</h2>
          <button
            type="button"
            aria-label="Fechar editor de foto"
            onClick={onClose}
          >
            <FaTimes aria-hidden="true" />
          </button>
        </header>

        <PhotoStage
          shape={shape}
          preview={preview}
          error={error}
          zoom={zoom}
          rotation={rotation}
          offset={offset}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onDragEnd={() => (drag.current = null)}
        />
        <PhotoControls
          shape={shape}
          onShapeChange={onShapeChange}
          zoom={zoom}
          onZoomChange={setZoom}
          rotation={rotation}
          onRotationChange={setRotation}
          tolerance={tolerance}
          onToleranceChange={setTolerance}
        />

        {error && <ErrorText role="alert">{error}</ErrorText>}

        <Actions>
          <button type="button" onClick={() => fileRef.current?.click()}>
            <FaUpload aria-hidden="true" /> Trocar imagem
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            aria-label="Trocar imagem no editor de foto"
            hidden
            onChange={(event) => void handleFile(event.target.files?.[0])}
          />
          <button
            type="button"
            disabled={!source || backgroundRemoved}
            onClick={handleRemoveBackground}
          >
            <FaEraser aria-hidden="true" />
            {backgroundRemoved ? 'Fundo removido' : 'Remover fundo'}
          </button>
          <button type="button" onClick={onClose}>
            Cancelar
          </button>
          <Primary
            type="button"
            disabled={!source || busy}
            onClick={() => void handleApply()}
          >
            <FaCheck aria-hidden="true" />
            {busy ? 'Aplicando...' : 'Aplicar foto'}
          </Primary>
        </Actions>
      </Panel>
    </Backdrop>
  );
}
