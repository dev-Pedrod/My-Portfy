import type { PointerEvent } from 'react';
import type { PhotoShape } from '../../photo';
import { Hint, Stage } from './styles';

type PhotoStageProps = {
  shape: PhotoShape;
  preview: string | null;
  error: string | null;
  zoom: number;
  rotation: number;
  offset: { x: number; y: number };
  onPointerDown: (event: PointerEvent<HTMLDivElement>) => void;
  onPointerMove: (event: PointerEvent<HTMLDivElement>) => void;
  onDragEnd: () => void;
};

/** Palco do recorte: preview arrastável com a máscara da forma. */
export default function PhotoStage({
  shape,
  preview,
  error,
  zoom,
  rotation,
  offset,
  onPointerDown,
  onPointerMove,
  onDragEnd,
}: PhotoStageProps) {
  return (
    <>
      <Stage
        data-shape={shape}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onDragEnd}
        onPointerCancel={onDragEnd}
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
    </>
  );
}
