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
import styled, { css } from 'styled-components';

import { removeBackground } from '../../../shared/lib/background-removal';
import { PHOTO_SHAPES, type PhotoShape } from '../photo';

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

        <Stage
          data-shape={shape}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        >
          {preview ? (
            <img
              src={preview}
              alt="Pré-visualização da foto editada"
              draggable={false}
              style={{
                transform: `translate(calc(-50% + ${offset.x * 100}%), calc(-50% + ${offset.y * 100}%)) scale(${zoom}) rotate(${rotation}deg)`,
              }}
            />
          ) : (
            <p>{error ?? 'Carregando foto...'}</p>
          )}
        </Stage>
        <Hint>
          Arraste para enquadrar. A forma vale para o portfólio público.
        </Hint>

        <Shapes role="group" aria-label="Forma da foto">
          {PHOTO_SHAPES.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={shape === option.value}
              onClick={() => onShapeChange(option.value)}
            >
              {option.label}
            </button>
          ))}
        </Shapes>

        <Slider>
          Zoom do recorte
          <input
            type="range"
            aria-label="Zoom do recorte"
            min={1}
            max={3}
            step={0.05}
            value={zoom}
            onChange={(event) => setZoom(Number(event.target.value))}
          />
        </Slider>
        <Slider>
          Girar
          <input
            type="range"
            aria-label="Girar foto"
            min={-180}
            max={180}
            step={1}
            value={rotation}
            onChange={(event) => setRotation(Number(event.target.value))}
          />
        </Slider>
        <RotateRow>
          <button
            type="button"
            onClick={() => setRotation((value) => value - 90)}
          >
            <FaUndoAlt aria-hidden="true" /> Girar à esquerda
          </button>
          <button
            type="button"
            onClick={() => setRotation((value) => value + 90)}
          >
            <FaRedoAlt aria-hidden="true" /> Girar à direita
          </button>
        </RotateRow>

        <Slider>
          Tolerância da remoção de fundo
          <input
            type="range"
            aria-label="Tolerância da remoção de fundo"
            min={5}
            max={80}
            step={1}
            value={tolerance}
            onChange={(event) => setTolerance(Number(event.target.value))}
          />
        </Slider>
        <Hint>
          Remove fundo uniforme conectado às bordas, direto no navegador.
          Confira o preview antes de aplicar.
        </Hint>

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

const Backdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: 60;
  display: grid;
  place-items: center;
  padding: 1.6rem;
  background: rgba(16, 21, 34, 0.55);
  overflow-y: auto;
`;

const Panel = styled.div`
  ${({ theme }) => css`
    width: min(64rem, 100%);
    max-height: calc(100dvh - 3.2rem);
    overflow-y: auto;
    padding: 2rem;
    border-radius: 2rem;
    background: ${theme.colors.surface};
    color: ${theme.colors.navy};
    font-family: 'Open Sans', sans-serif;

    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 1.6rem;
    }
    h2 {
      font-family: 'Montserrat', sans-serif;
      font-size: 2rem;
    }
    button {
      min-height: 4rem;
      padding: 0 1.4rem;
      border: 0.1rem solid ${theme.colors.border};
      border-radius: ${theme.radii.pill};
      background: ${theme.colors.surface};
      color: inherit;
      font: inherit;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 0.6rem;
    }
    button:focus-visible,
    input:focus-visible {
      outline: 0.25rem solid ${theme.colors.mintDark};
      outline-offset: 0.2rem;
    }
    button:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }
  `}
`;

const Stage = styled.div`
  ${({ theme }) => css`
    position: relative;
    aspect-ratio: 4 / 3;
    overflow: hidden;
    border-radius: 46% 54% 52% 48% / 44% 46% 54% 56%;
    background:
      linear-gradient(45deg, ${theme.colors.mintSoft} 25%, transparent 25%),
      linear-gradient(-45deg, ${theme.colors.mintSoft} 25%, transparent 25%),
      ${theme.colors.surface};
    background-size: 2rem 2rem;
    cursor: grab;
    touch-action: none;
    user-select: none;

    &[data-shape='circle'] {
      aspect-ratio: 1;
      border-radius: 50%;
    }
    &[data-shape='rounded'] {
      border-radius: 2.4rem;
    }
    &[data-shape='arch'] {
      border-radius: 999px 999px 2.4rem 2.4rem;
    }
    &[data-shape='rectangle'] {
      border-radius: 0.8rem;
    }
    &[data-shape='none'] {
      border-radius: 0;
    }
    img {
      position: absolute;
      left: 50%;
      top: 50%;
      width: 100%;
      height: 100%;
      object-fit: cover;
      max-width: none;
      pointer-events: none;
    }
    p {
      padding: 2rem;
      font-size: 1.5rem;
    }
  `}
`;

const Hint = styled.p`
  ${({ theme }) => css`
    margin-top: 0.8rem;
    font-size: 1.35rem;
    color: ${theme.colors.textMuted};
  `}
`;

const Shapes = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.8rem;
  margin-top: 1.4rem;

  button[aria-pressed='true'] {
    background: #a0f3d0;
    border-color: #0e7a4f;
  }
`;

const Slider = styled.label`
  display: grid;
  gap: 0.4rem;
  margin-top: 1.2rem;
  font-size: 1.4rem;
  font-weight: 700;

  input {
    width: 100%;
    min-height: 3.2rem;
    accent-color: #0e7a4f;
  }
`;

const RotateRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.8rem;
  margin-top: 0.8rem;
`;

const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.8rem;
  margin-top: 1.8rem;
`;

const Primary = styled.button`
  background: #5cebae !important;
  color: #101522 !important;
  border-color: #5cebae !important;
`;

const ErrorText = styled.p`
  margin-top: 1.2rem;
  font-size: 1.4rem;
  color: #b00020;
`;
