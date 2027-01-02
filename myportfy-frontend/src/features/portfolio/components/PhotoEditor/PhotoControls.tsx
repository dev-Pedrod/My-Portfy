import { FaRedoAlt, FaUndoAlt } from 'react-icons/fa';
import { PHOTO_SHAPES, type PhotoShape } from '../../photo';
import { Hint, RotateRow, Shapes, Slider } from './styles';

type PhotoControlsProps = {
  shape: PhotoShape;
  onShapeChange: (shape: PhotoShape) => void;
  zoom: number;
  onZoomChange: (value: number) => void;
  rotation: number;
  onRotationChange: (value: number | ((current: number) => number)) => void;
  tolerance: number;
  onToleranceChange: (value: number) => void;
};

/** Controles do editor: forma, zoom, rotação e tolerância do fundo. */
export default function PhotoControls({
  shape,
  onShapeChange,
  zoom,
  onZoomChange,
  rotation,
  onRotationChange,
  tolerance,
  onToleranceChange,
}: PhotoControlsProps) {
  return (
    <>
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
          onChange={(event) => onZoomChange(Number(event.target.value))}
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
          onChange={(event) => onRotationChange(Number(event.target.value))}
        />
      </Slider>
      <RotateRow>
        <button
          type="button"
          onClick={() => onRotationChange((value) => value - 90)}
        >
          <FaUndoAlt aria-hidden="true" /> Girar à esquerda
        </button>
        <button
          type="button"
          onClick={() => onRotationChange((value) => value + 90)}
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
          onChange={(event) => onToleranceChange(Number(event.target.value))}
        />
      </Slider>
      <Hint>
        Remove fundo uniforme conectado às bordas, direto no navegador. Confira
        o preview antes de aplicar.
      </Hint>
    </>
  );
}
