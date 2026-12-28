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

/** Itera os toques alterados de um evento (a lista é indexada, sem iterador). */
const forEachChangedTouch = (event: TouchEvent, fn: (touch: Touch) => void) => {
  for (let i = 0; i < event.changedTouches.length; i += 1) {
    fn(event.changedTouches[i]);
  }
};

/** Canto do retângulo sob o alvo do gesto, quando o alvo é uma alça. */
const cornerFromTarget = (
  target: EventTarget | null,
): DetailCropCorner | null => {
  const corner = (target as HTMLElement | null)?.dataset?.corner;
  return (corner as DetailCropCorner | undefined) ?? null;
};

/**
 * Chave de um dedo/cursor na máquina de gestos: `p<pointerId>` do
 * fluxo de ponteiro, `t<identifier>` do fluxo de toque — os dois
 * alimentam a MESMA máquina, sem geometria duplicada.
 */
type GestureKey = string;

type FeedGesture = {
  pointers: Map<GestureKey, Point>;
  startPoint: Point;
  startFrame: FeedFrame;
  pinchDistance: number;
};

type CropGesture = {
  pointers: Map<GestureKey, Point>;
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
  // Os listeners nativos de toque são registrados uma vez por aba
  // e enxergam o estado por refs, como o restante dos gestos.
  const aspectChoiceRef = useRef(aspectChoice);
  aspectChoiceRef.current = aspectChoice;
  const naturalRatioRef = useRef(naturalRatio);
  naturalRatioRef.current = naturalRatio;
  const feedStageRef = useRef<HTMLDivElement>(null);
  const cropStageRef = useRef<HTMLDivElement>(null);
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
  //
  // O núcleo abaixo recebe pontos crus (chave do gesto + posição)
  // e é alimentado por DOIS fluxos: os Pointer Events (mouse e
  // caneta) e os listeners nativos de toque registrados mais
  // abaixo (#1020). Toque NÃO entra pelo fluxo de ponteiro: no
  // Safari do iOS o navegador assume o gesto e o cancela no meio
  // (pointercancel), então o dedo tem caminho próprio.

  const capturePointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Ponteiro sem captura disponível: o gesto segue pelos eventos.
    }
  };

  const feedGestureDown = (key: GestureKey, point: Point) => {
    const gesture = feedGestureRef.current ?? {
      pointers: new Map<GestureKey, Point>(),
      startPoint: point,
      startFrame: feedRef.current,
      pinchDistance: 0,
    };
    gesture.pointers.set(key, point);
    if (gesture.pointers.size === 1) {
      gesture.startPoint = point;
      gesture.startFrame = feedRef.current;
    }
    if (gesture.pointers.size === 2) {
      const [first, second] = [...gesture.pointers.values()];
      gesture.pinchDistance = distance(first, second);
      gesture.startFrame = feedRef.current;
    }
    feedGestureRef.current = gesture;
  };

  const feedGestureMove = (key: GestureKey, point: Point) => {
    const gesture = feedGestureRef.current;
    if (!gesture || !gesture.pointers.has(key)) return;
    gesture.pointers.set(key, point);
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
    const rect = feedStageRef.current?.getBoundingClientRect();
    if (!rect) return;
    setFeed(
      panFeedFrame(
        gesture.startFrame,
        point.x - gesture.startPoint.x,
        point.y - gesture.startPoint.y,
        rect.width,
        rect.height,
      ),
    );
  };

  const feedGestureEnd = (key: GestureKey) => {
    const gesture = feedGestureRef.current;
    if (!gesture) return;
    gesture.pointers.delete(key);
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

  const handleFeedPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') return;
    capturePointer(event);
    feedGestureDown(`p${event.pointerId}`, {
      x: event.clientX,
      y: event.clientY,
    });
  };

  const handleFeedPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') return;
    feedGestureMove(`p${event.pointerId}`, {
      x: event.clientX,
      y: event.clientY,
    });
  };

  const endFeedPointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') return;
    feedGestureEnd(`p${event.pointerId}`);
  };

  // ----- Gestos da aba "Post aberto": mover, cantos e pinça -----
  // Mesmo desenho da aba do feed: núcleo de pontos crus, alimentado
  // pelo fluxo de ponteiro (mouse/caneta) e pelos listeners nativos
  // de toque (#1020) — o dedo não depende do fluxo que o Safari
  // cancela no meio do gesto.

  const fractionPoint = (clientX: number, clientY: number): Point => {
    const rect = cropStageRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: rect.width > 0 ? (clientX - rect.left) / rect.width : 0,
      y: rect.height > 0 ? (clientY - rect.top) / rect.height : 0,
    };
  };

  const cropGestureDown = ({
    key,
    clientX,
    clientY,
    corner,
  }: {
    key: GestureKey;
    clientX: number;
    clientY: number;
    corner: DetailCropCorner | null;
  }) => {
    const current = cropRef.current;
    if (!current) return;
    const choice = aspectChoiceRef.current;
    const ratio = naturalRatioRef.current;
    const gesture = cropGestureRef.current ?? {
      pointers: new Map<GestureKey, Point>(),
      mode: 'move' as const,
      corner: null,
      startPoint: fractionPoint(clientX, clientY),
      startCrop: current,
      pinchDistance: 0,
      aspectLock:
        typeof choice === 'number' && ratio
          ? { aspect: choice, naturalRatio: ratio }
          : null,
    };
    gesture.pointers.set(key, { x: clientX, y: clientY });
    if (gesture.pointers.size === 2) {
      const [first, second] = [...gesture.pointers.values()];
      gesture.mode = 'pinch';
      gesture.pinchDistance = distance(first, second);
      gesture.startCrop = cropRef.current ?? current;
    } else if (corner) {
      gesture.mode = 'resize';
      gesture.corner = corner;
      gesture.startPoint = fractionPoint(clientX, clientY);
      gesture.startCrop = current;
    } else {
      const point = fractionPoint(clientX, clientY);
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

  const cropGestureMove = (
    key: GestureKey,
    clientX: number,
    clientY: number,
  ) => {
    const gesture = cropGestureRef.current;
    if (!gesture || !gesture.pointers.has(key)) return;
    gesture.pointers.set(key, { x: clientX, y: clientY });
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
    const point = fractionPoint(clientX, clientY);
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

  const cropGestureEnd = (key: GestureKey) => {
    const gesture = cropGestureRef.current;
    if (!gesture) return;
    gesture.pointers.delete(key);
    if (gesture.pointers.size === 0) {
      cropGestureRef.current = null;
      return;
    }
    // Pinça virou um dedo só: ele passa a mover o corte, do ponto
    // e do retângulo atuais, sem saltar para o início da pinça.
    if (gesture.pointers.size === 1 && gesture.mode === 'pinch') {
      const [remaining] = [...gesture.pointers.values()];
      gesture.mode = 'move';
      gesture.corner = null;
      gesture.startPoint = fractionPoint(remaining.x, remaining.y);
      gesture.startCrop = cropRef.current ?? gesture.startCrop;
    }
  };

  const handleCropPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') return;
    if (!cropRef.current) return;
    capturePointer(event);
    cropGestureDown({
      key: `p${event.pointerId}`,
      clientX: event.clientX,
      clientY: event.clientY,
      corner: cornerFromTarget(event.target),
    });
  };

  const handleCropPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') return;
    cropGestureMove(`p${event.pointerId}`, event.clientX, event.clientY);
  };

  const endCropPointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') return;
    cropGestureEnd(`p${event.pointerId}`);
  };

  // Gestos de TOQUE dos dois palcos (#1020, 2ª causa raiz): o
  // editor só escutava Pointer Events, e no Safari do iOS o
  // navegador assume o gesto de toque sobre o palco — dispara
  // `pointercancel` logo depois do `pointerdown` e os movimentos
  // de ponteiro nunca chegam (o `touch-action: none` do CSS não
  // basta lá). O dedo então não movia NADA: foco e retângulo só
  // mudavam por chips e slider, e o salvar nem chamava o PATCH
  // (sem divergência, por desenho). Os listeners nativos abaixo,
  // não-passivos com preventDefault no início e no movimento,
  // são o caminho que o navegador não rouba: eles alimentam a
  // MESMA máquina de gestos do ponteiro (mouse/caneta seguem no
  // fluxo de ponteiro; toque de ponteiro é ignorado lá para o
  // mesmo dedo não dirigir duas vezes).
  useEffect(() => {
    const element = feedStageRef.current;
    if (!element || tab !== 'feed') return;
    const onTouchStart = (event: TouchEvent) => {
      event.preventDefault();
      forEachChangedTouch(event, (touch) =>
        feedGestureDown(`t${touch.identifier}`, {
          x: touch.clientX,
          y: touch.clientY,
        }),
      );
    };
    const onTouchMove = (event: TouchEvent) => {
      event.preventDefault();
      forEachChangedTouch(event, (touch) =>
        feedGestureMove(`t${touch.identifier}`, {
          x: touch.clientX,
          y: touch.clientY,
        }),
      );
    };
    const onTouchEnd = (event: TouchEvent) => {
      forEachChangedTouch(event, (touch) =>
        feedGestureEnd(`t${touch.identifier}`),
      );
    };
    element.addEventListener('touchstart', onTouchStart, { passive: false });
    element.addEventListener('touchmove', onTouchMove, { passive: false });
    element.addEventListener('touchend', onTouchEnd);
    element.addEventListener('touchcancel', onTouchEnd);
    return () => {
      element.removeEventListener('touchstart', onTouchStart);
      element.removeEventListener('touchmove', onTouchMove);
      element.removeEventListener('touchend', onTouchEnd);
      element.removeEventListener('touchcancel', onTouchEnd);
    };
    // Os núcleos de gesto só leem refs e setState (estáveis): o
    // registro vale para a aba inteira, como o da roda acima.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  useEffect(() => {
    const element = cropStageRef.current;
    if (!element || tab !== 'detail') return;
    const onTouchStart = (event: TouchEvent) => {
      event.preventDefault();
      forEachChangedTouch(event, (touch) =>
        cropGestureDown({
          key: `t${touch.identifier}`,
          clientX: touch.clientX,
          clientY: touch.clientY,
          corner: cornerFromTarget(touch.target),
        }),
      );
    };
    const onTouchMove = (event: TouchEvent) => {
      event.preventDefault();
      forEachChangedTouch(event, (touch) =>
        cropGestureMove(`t${touch.identifier}`, touch.clientX, touch.clientY),
      );
    };
    const onTouchEnd = (event: TouchEvent) => {
      forEachChangedTouch(event, (touch) =>
        cropGestureEnd(`t${touch.identifier}`),
      );
    };
    element.addEventListener('touchstart', onTouchStart, { passive: false });
    element.addEventListener('touchmove', onTouchMove, { passive: false });
    element.addEventListener('touchend', onTouchEnd);
    element.addEventListener('touchcancel', onTouchEnd);
    return () => {
      element.removeEventListener('touchstart', onTouchStart);
      element.removeEventListener('touchmove', onTouchMove);
      element.removeEventListener('touchend', onTouchEnd);
      element.removeEventListener('touchcancel', onTouchEnd);
    };
    // Idem ao palco do feed: os núcleos só leem refs e setState.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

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
              ref={cropStageRef}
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
