import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type SyntheticEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { FiX } from 'react-icons/fi';

import { useDialogFocus } from '../../../../../shared/ui/useDialogFocus';
import { feedImageFit } from '../../PostComponent/feed-image-fit';
import {
  FEED_FRAME_DEFAULT,
  feedFrameStyle,
  hasFeedFrame,
  largestDetailCrop,
  moveDetailCrop,
  panFeedFrame,
  resizeDetailCrop,
  scaleDetailCrop,
  setFeedFrameScale,
  zoomFeedFrame,
  type DetailCrop,
  type DetailCropCorner,
  type FeedFrame,
  type ImageFrame,
} from '../../PostComponent/feed-image-frame';
import * as Styled from './styles';

type FrameEditorProps = {
  /** URL da foto em edição (prévia local ou a salva na galeria). */
  imageUrl: string;
  /** Ajuste atual da foto: o editor abre dele e só confirma no "Pronto". */
  initialFrame: ImageFrame;
  onDone: (frame: ImageFrame) => void;
  onClose: () => void;
};

type EditorTab = 'feed' | 'detail';

/** Formato travado escolhido: um número (proporção em pixels) ou livre/original. */
type AspectChoice = 'original' | 'free' | number;

const ASPECT_CHIPS: Array<{ label: string; value: number }> = [
  { label: '1:1', value: 1 },
  { label: '4:5', value: 4 / 5 },
  { label: '3:2', value: 3 / 2 },
  { label: '16:9', value: 16 / 9 },
];

/** Corte inicial ao escolher "Livre" sem corte: o centro da foto. */
const FREE_STARTER_CROP: DetailCrop = {
  x: 0.1,
  y: 0.1,
  width: 0.8,
  height: 0.8,
};

type Point = { x: number; y: number };

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

type FeedGesture = {
  pointers: Map<number, Point>;
  startPoint: Point;
  startFrame: FeedFrame;
  pinchDistance: number;
};

type CropGesture = {
  pointers: Map<number, Point>;
  mode: 'move' | 'resize' | 'pinch';
  corner: DetailCropCorner | null;
  startPoint: Point;
  startCrop: DetailCrop;
  pinchDistance: number;
  aspectLock: { aspect: number; naturalRatio: number } | null;
};

/**
 * Editor de ajuste da foto do post (#1014): duas exibições
 * independentes da mesma foto — o enquadramento do feed (aba "No
 * feed": arrastar e zoom sobre a moldura do card) e o corte livre
 * do post aberto (aba "Post aberto": retângulo de qualquer
 * formato sobre a foto inteira). A matemática é a compartilhada
 * de `feed-image-frame` — a mesma que a exibição usa. Mexer e
 * fechar sem "Pronto" não muda nada; "Pronto" devolve o ajuste ao
 * composer, que só chama a API se ele diferir do salvo.
 */
export const FrameEditor = ({
  imageUrl,
  initialFrame,
  onDone,
  onClose,
}: FrameEditorProps) => {
  const dialogRef = useDialogFocus<HTMLDivElement>(onClose);
  const [tab, setTab] = useState<EditorTab>('feed');
  const [feed, setFeed] = useState<FeedFrame>({
    focusX: initialFrame.focusX,
    focusY: initialFrame.focusY,
    scale: initialFrame.scale,
  });
  const [crop, setCrop] = useState<DetailCrop | null>(initialFrame.detailCrop);
  const [aspectChoice, setAspectChoice] = useState<AspectChoice>(
    initialFrame.detailCrop ? 'free' : 'original',
  );
  // Proporção natural da foto, medida no carregamento: os chips de
  // formato e a trava de proporção do corte trabalham em pixels.
  const [naturalRatio, setNaturalRatio] = useState<number | null>(null);

  const feedRef = useRef(feed);
  feedRef.current = feed;
  const cropRef = useRef(crop);
  cropRef.current = crop;
  const feedStageRef = useRef<HTMLDivElement>(null);
  const feedGestureRef = useRef<FeedGesture | null>(null);
  const cropGestureRef = useRef<CropGesture | null>(null);

  const handleImageLoad = (event: SyntheticEvent<HTMLImageElement>) => {
    const img = event.currentTarget;
    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
      setNaturalRatio(img.naturalWidth / img.naturalHeight);
    }
  };

  // Roda do mouse sobre a prévia do feed ajusta o zoom; listener
  // nativo porque o onWheel do React é passivo (não previne o
  // scroll da página), como no gesto dos cards do portfólio.
  useEffect(() => {
    const element = feedStageRef.current;
    if (!element || tab !== 'feed') return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      setFeed((current) =>
        zoomFeedFrame(current, Math.exp(-event.deltaY / 300)),
      );
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, [tab]);

  const feedAdjusted = hasFeedFrame(feed);
  const detailAdjusted = crop !== null;
  // Encaixe da prévia = o da exibição (#1019): com ajuste, o
  // cover do frame; sem ajuste, a regra híbrida da #857 sobre a
  // proporção medida da foto (inteira de 4:5 para cima) — a MESMA
  // função que o card usa, para a prévia não prometer um recorte
  // que o feed não faz.
  const previewFit = feedAdjusted ? 'cover' : feedImageFit(naturalRatio);

  // ----- Gestos da aba "No feed": arrastar (foco) e pinça (zoom) -----

  const capturePointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Ponteiro sem captura disponível: o gesto segue pelos eventos.
    }
  };

  const handleFeedPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    capturePointer(event);
    const gesture = feedGestureRef.current ?? {
      pointers: new Map<number, Point>(),
      startPoint: { x: event.clientX, y: event.clientY },
      startFrame: feedRef.current,
      pinchDistance: 0,
    };
    gesture.pointers.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    if (gesture.pointers.size === 1) {
      gesture.startPoint = { x: event.clientX, y: event.clientY };
      gesture.startFrame = feedRef.current;
    }
    if (gesture.pointers.size === 2) {
      const [first, second] = [...gesture.pointers.values()];
      gesture.pinchDistance = distance(first, second);
      gesture.startFrame = feedRef.current;
    }
    feedGestureRef.current = gesture;
  };

  const handleFeedPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const gesture = feedGestureRef.current;
    if (!gesture || !gesture.pointers.has(event.pointerId)) return;
    gesture.pointers.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    if (gesture.pointers.size === 2) {
      const [first, second] = [...gesture.pointers.values()];
      const current = distance(first, second);
      if (gesture.pinchDistance > 0 && current > 0) {
        setFeed(
          zoomFeedFrame(gesture.startFrame, current / gesture.pinchDistance),
        );
      }
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    setFeed(
      panFeedFrame(
        gesture.startFrame,
        event.clientX - gesture.startPoint.x,
        event.clientY - gesture.startPoint.y,
        rect.width,
        rect.height,
      ),
    );
  };

  const endFeedPointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    const gesture = feedGestureRef.current;
    if (!gesture) return;
    gesture.pointers.delete(event.pointerId);
    if (gesture.pointers.size === 0) {
      feedGestureRef.current = null;
      return;
    }
    // Pinça virou um dedo só: o arrasto recomeça do ponto e do
    // frame atuais, sem saltar para o início da pinça.
    if (gesture.pointers.size === 1) {
      const [remaining] = [...gesture.pointers.values()];
      gesture.startPoint = remaining;
      gesture.startFrame = feedRef.current;
      gesture.pinchDistance = 0;
    }
  };

  // ----- Gestos da aba "Post aberto": mover, cantos e pinça -----

  const fractionPoint = (event: ReactPointerEvent<HTMLDivElement>): Point => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: rect.width > 0 ? (event.clientX - rect.left) / rect.width : 0,
      y: rect.height > 0 ? (event.clientY - rect.top) / rect.height : 0,
    };
  };

  const handleCropPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const current = cropRef.current;
    if (!current) return;
    capturePointer(event);
    const corner = (event.target as HTMLElement).dataset.corner as
      DetailCropCorner | undefined;
    const gesture = cropGestureRef.current ?? {
      pointers: new Map<number, Point>(),
      mode: 'move' as const,
      corner: null,
      startPoint: fractionPoint(event),
      startCrop: current,
      pinchDistance: 0,
      aspectLock:
        typeof aspectChoice === 'number' && naturalRatio
          ? { aspect: aspectChoice, naturalRatio }
          : null,
    };
    gesture.pointers.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    if (gesture.pointers.size === 2) {
      const [first, second] = [...gesture.pointers.values()];
      gesture.mode = 'pinch';
      gesture.pinchDistance = distance(first, second);
      gesture.startCrop = cropRef.current ?? current;
    } else if (corner) {
      gesture.mode = 'resize';
      gesture.corner = corner;
      gesture.startPoint = fractionPoint(event);
      gesture.startCrop = current;
    } else {
      const point = fractionPoint(event);
      const inside =
        point.x >= current.x &&
        point.x <= current.x + current.width &&
        point.y >= current.y &&
        point.y <= current.y + current.height;
      if (!inside) return;
      gesture.mode = 'move';
      gesture.corner = null;
      gesture.startPoint = point;
      gesture.startCrop = current;
    }
    cropGestureRef.current = gesture;
  };

  const handleCropPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const gesture = cropGestureRef.current;
    if (!gesture || !gesture.pointers.has(event.pointerId)) return;
    gesture.pointers.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    if (gesture.mode === 'pinch' && gesture.pointers.size === 2) {
      const [first, second] = [...gesture.pointers.values()];
      const current = distance(first, second);
      if (gesture.pinchDistance > 0 && current > 0) {
        setCrop(
          scaleDetailCrop(gesture.startCrop, current / gesture.pinchDistance),
        );
      }
      return;
    }
    const point = fractionPoint(event);
    const deltaX = point.x - gesture.startPoint.x;
    const deltaY = point.y - gesture.startPoint.y;
    if (gesture.mode === 'resize' && gesture.corner) {
      setCrop(
        resizeDetailCrop(
          gesture.startCrop,
          gesture.corner,
          deltaX,
          deltaY,
          gesture.aspectLock,
        ),
      );
    } else if (gesture.mode === 'move') {
      setCrop(moveDetailCrop(gesture.startCrop, deltaX, deltaY));
    }
  };

  const endCropPointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    const gesture = cropGestureRef.current;
    if (!gesture) return;
    gesture.pointers.delete(event.pointerId);
    if (gesture.pointers.size === 0) {
      cropGestureRef.current = null;
      return;
    }
    // Pinça virou um dedo só: ele passa a mover o corte, do ponto
    // e do retângulo atuais, sem saltar para o início da pinça.
    if (gesture.pointers.size === 1 && gesture.mode === 'pinch') {
      const [remaining] = [...gesture.pointers.values()];
      const rect = event.currentTarget.getBoundingClientRect();
      gesture.mode = 'move';
      gesture.corner = null;
      gesture.startPoint = {
        x: rect.width > 0 ? (remaining.x - rect.left) / rect.width : 0,
        y: rect.height > 0 ? (remaining.y - rect.top) / rect.height : 0,
      };
      gesture.startCrop = cropRef.current ?? gesture.startCrop;
    }
  };

  // ----- Chips de formato da aba "Post aberto" -----

  const cropCenter = (value: DetailCrop | null): Point =>
    value
      ? { x: value.x + value.width / 2, y: value.y + value.height / 2 }
      : { x: 0.5, y: 0.5 };

  const chooseOriginal = () => {
    setAspectChoice('original');
    setCrop(null);
  };

  const chooseFree = () => {
    setAspectChoice('free');
    if (!cropRef.current) setCrop(FREE_STARTER_CROP);
  };

  const chooseAspect = (aspect: number) => {
    setAspectChoice(aspect);
    if (naturalRatio) {
      setCrop(
        largestDetailCrop(aspect, naturalRatio, cropCenter(cropRef.current)),
      );
    }
  };

  const handleRestore = () => {
    if (tab === 'feed') {
      setFeed(FEED_FRAME_DEFAULT);
    } else {
      chooseOriginal();
    }
  };

  const handleDone = () => {
    onDone({
      focusX: feed.focusX,
      focusY: feed.focusY,
      scale: feed.scale,
      detailCrop: crop,
    });
  };

  return createPortal(
    <>
      <Styled.Overlay onClick={onClose} />
      <Styled.ContainerModal
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Ajustar foto"
      >
        <Styled.Handle aria-hidden="true" />
        <Styled.Header>
          <Styled.Title>Ajustar foto</Styled.Title>
          <Styled.CloseButton
            type="button"
            aria-label="Fechar ajuste"
            onClick={onClose}
          >
            <FiX aria-hidden="true" size={20} />
          </Styled.CloseButton>
        </Styled.Header>

        <Styled.Tabs role="tablist" aria-label="Exibição a ajustar">
          <Styled.Tab
            type="button"
            role="tab"
            aria-selected={tab === 'feed'}
            aria-label={feedAdjusted ? 'No feed (com ajuste)' : 'No feed'}
            $active={tab === 'feed'}
            onClick={() => setTab('feed')}
          >
            No feed
            {feedAdjusted && <Styled.TabDot aria-hidden="true" />}
          </Styled.Tab>
          <Styled.Tab
            type="button"
            role="tab"
            aria-selected={tab === 'detail'}
            aria-label={
              detailAdjusted ? 'Post aberto (com ajuste)' : 'Post aberto'
            }
            $active={tab === 'detail'}
            onClick={() => setTab('detail')}
          >
            Post aberto
            {detailAdjusted && <Styled.TabDot aria-hidden="true" />}
          </Styled.Tab>
        </Styled.Tabs>

        {tab === 'feed' ? (
          <>
            <Styled.FeedStage
              ref={feedStageRef}
              $fit={previewFit}
              onPointerDown={handleFeedPointerDown}
              onPointerMove={handleFeedPointerMove}
              onPointerUp={endFeedPointer}
              onPointerCancel={endFeedPointer}
            >
              <Styled.FeedStageImage
                src={imageUrl}
                alt=""
                draggable={false}
                style={{ objectFit: previewFit, ...feedFrameStyle(feed) }}
                onLoad={handleImageLoad}
              />
            </Styled.FeedStage>
            <Styled.ZoomRow>
              <Styled.ZoomLabel htmlFor="frame-editor-zoom">
                Zoom
              </Styled.ZoomLabel>
              <Styled.ZoomInput
                id="frame-editor-zoom"
                type="range"
                min={1}
                max={4}
                step={0.01}
                value={feed.scale}
                onChange={(event) =>
                  setFeed((current) =>
                    setFeedFrameScale(current, Number(event.target.value)),
                  )
                }
              />
              <Styled.ZoomValue aria-hidden="true">
                {`${feed.scale.toFixed(1).replace('.', ',')}×`}
              </Styled.ZoomValue>
            </Styled.ZoomRow>
          </>
        ) : (
          <>
            <Styled.CropStage
              $naturalRatio={naturalRatio}
              onPointerDown={handleCropPointerDown}
              onPointerMove={handleCropPointerMove}
              onPointerUp={endCropPointer}
              onPointerCancel={endCropPointer}
            >
              <Styled.CropStageImage
                src={imageUrl}
                alt=""
                draggable={false}
                onLoad={handleImageLoad}
              />
              {crop && (
                <Styled.CropRect
                  style={{
                    left: `${crop.x * 100}%`,
                    top: `${crop.y * 100}%`,
                    width: `${crop.width * 100}%`,
                    height: `${crop.height * 100}%`,
                  }}
                >
                  {(['nw', 'ne', 'sw', 'se'] as DetailCropCorner[]).map(
                    (corner) => (
                      <Styled.CropHandle
                        key={corner}
                        $corner={corner}
                        data-corner={corner}
                      />
                    ),
                  )}
                </Styled.CropRect>
              )}
            </Styled.CropStage>
            <Styled.Chips role="group" aria-label="Formato do corte">
              <Styled.Chip
                type="button"
                $active={aspectChoice === 'original'}
                aria-pressed={aspectChoice === 'original'}
                onClick={chooseOriginal}
              >
                Original
              </Styled.Chip>
              <Styled.Chip
                type="button"
                $active={aspectChoice === 'free'}
                aria-pressed={aspectChoice === 'free'}
                onClick={chooseFree}
              >
                Livre
              </Styled.Chip>
              {ASPECT_CHIPS.map((chip) => (
                <Styled.Chip
                  key={chip.label}
                  type="button"
                  $active={aspectChoice === chip.value}
                  aria-pressed={aspectChoice === chip.value}
                  disabled={!naturalRatio}
                  onClick={() => chooseAspect(chip.value)}
                >
                  {chip.label}
                </Styled.Chip>
              ))}
            </Styled.Chips>
          </>
        )}

        <Styled.Footer>
          <Styled.RestoreButton type="button" onClick={handleRestore}>
            Restaurar
          </Styled.RestoreButton>
          <Styled.DoneButton type="button" onClick={handleDone}>
            Pronto
          </Styled.DoneButton>
        </Styled.Footer>
      </Styled.ContainerModal>
    </>,
    document.body,
  );
};
