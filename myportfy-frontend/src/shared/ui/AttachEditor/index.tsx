import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { createPortal } from 'react-dom';
import {
  FiCrop,
  FiDroplet,
  FiEdit2,
  FiMinus,
  FiPlus,
  FiRotateCcw,
  FiRotateCw,
  FiSliders,
} from 'react-icons/fi';

import { useDialogFocus } from '../useDialogFocus';
import { burnAttachEdit, type BurnResult } from './burn';
import {
  clampEdit,
  composeFilter,
  computeLayout,
  DEFAULT_EDIT,
  FILTER_PRESETS,
  isEdited,
  MAX_ZOOM,
  MIN_ZOOM,
  type AttachEdit,
  type FilterId,
} from './model';
import * as Styled from './styles';

export type AttachPhoto = {
  key: string;
  url: string;
  /** GIF não entra em edição (viraria foto parada): publica como está. */
  isGif: boolean;
  /** PNG mantém PNG na queima; o resto sai JPEG. */
  isPng: boolean;
};

type AttachEditorProps = {
  photos: AttachPhoto[];
  initialIndex: number;
  onDone: (burned: Map<string, BurnResult>) => void;
  onClose: () => void;
};

type ToolId = 'crop' | 'adjust' | 'filters';
type CropTab = 'zoom' | 'rotate' | 'aspect';

const TOOL_TITLES: Record<ToolId, string> = {
  crop: 'Recortar',
  adjust: 'Ajustes',
  filters: 'Filtros',
};

type Point = { x: number; y: number };

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

const round2 = (value: number) => Math.round(value * 100) / 100;

type Gesture = {
  pointers: Map<string, Point>;
  startPoint: Point;
  startDx: number;
  startDy: number;
  startZoom: number;
  pinchDistance: number;
};

/**
 * Editor de foto ao anexar, no fluxo do LinkedIn (proposta de
 * 2026-12-28): anexar NÃO anexa direto — abre este editor em
 * tela cheia no celular (modal grande no PC), palco escuro, e
 * só o "Avançar" anexa, queimando as edições de cada foto em
 * canvas. A tela principal mostra a prévia do que vai anexado,
 * a faixa de miniaturas (cada foto guarda a própria edição) e o
 * botão Editar, que abre as ferramentas da foto ativa: Recortar
 * (janela de proporção fixa — Original ou 1:1 — com a foto
 * móvel por arrasto/pinça e as abas Zoom, Girar e Proporção),
 * Ajustes (brilho, contraste, saturação) e Filtros (presets).
 * Nas ferramentas, "Cancelar" descarta o que foi mexido na
 * sessão e "Concluído" aplica; o ícone de restaurar zera a
 * edição da foto. GIF não entra em edição: aparece com o aviso
 * e anexa original. Os gestos seguem a máquina do #1020:
 * ponteiro para mouse/caneta e listeners nativos de toque para
 * o dedo, que o Safari não rouba no meio do gesto.
 */
export const AttachEditor = ({
  photos,
  initialIndex,
  onDone,
  onClose,
}: AttachEditorProps) => {
  const [index, setIndex] = useState(
    Math.min(Math.max(initialIndex, 0), Math.max(photos.length - 1, 0)),
  );
  const [edits, setEdits] = useState<Record<string, AttachEdit>>({});
  const [ratios, setRatios] = useState<Record<string, number>>({});
  const [view, setView] = useState<'main' | 'tools'>('main');
  const [tool, setTool] = useState<ToolId>('crop');
  const [cropTab, setCropTab] = useState<CropTab>('zoom');
  const [snapshot, setSnapshot] = useState<AttachEdit>(DEFAULT_EDIT);
  const [burning, setBurning] = useState(false);
  const [stageEl, setStageEl] = useState<HTMLDivElement | null>(null);
  const [stageSize, setStageSize] = useState({ w: 0, h: 0 });

  const dialogRef = useDialogFocus<HTMLDivElement>(() => {
    if (viewRef.current === 'tools') {
      cancelTools();
    } else {
      onClose();
    }
  });

  const photo = photos[index];
  const edit = (photo && edits[photo.key]) || DEFAULT_EDIT;
  const ratio = photo ? ratios[photo.key] : undefined;

  const editRef = useRef(edit);
  editRef.current = edit;
  const ratioRef = useRef(ratio);
  ratioRef.current = ratio;
  const viewRef = useRef(view);
  viewRef.current = view;
  const photoRef = useRef(photo);
  photoRef.current = photo;
  const gestureRef = useRef<Gesture | null>(null);

  const layout =
    stageSize.w > 0 && ratio
      ? computeLayout(stageSize.w, stageSize.h, 24, ratio, edit)
      : null;
  const layoutRef = useRef(layout);
  layoutRef.current = layout;

  // Proporção natural de cada foto (a prévia e os gestos
  // trabalham só com ela; a queima mede a imagem de novo).
  useEffect(() => {
    let alive = true;
    photos.forEach((item) => {
      const img = new Image();
      img.onload = () => {
        if (alive && img.naturalWidth > 0) {
          setRatios((current) =>
            current[item.key]
              ? current
              : {
                  ...current,
                  [item.key]: img.naturalWidth / img.naturalHeight,
                },
          );
        }
      };
      img.src = item.url;
    });
    return () => {
      alive = false;
    };
  }, [photos]);

  // Medição do palco (a área muda ao trocar de tela). Sem
  // ResizeObserver (jsdom dos testes), cai para o resize da
  // janela — a prévia só não acompanha troca de tamanho do
  // contêiner, nunca quebra.
  useEffect(() => {
    if (!stageEl) return;
    const update = () => {
      const rect = stageEl.getBoundingClientRect();
      setStageSize({ w: rect.width, h: rect.height });
    };
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(stageEl);
    return () => observer.disconnect();
  }, [stageEl]);

  const setPhotoEdit = (next: AttachEdit) => {
    const current = photoRef.current;
    if (!current) return;
    setEdits((state) => ({ ...state, [current.key]: next }));
  };

  const updateEdit = (patch: Partial<AttachEdit>) => {
    const currentRatio = ratioRef.current;
    const merged = { ...editRef.current, ...patch };
    setPhotoEdit(currentRatio ? clampEdit(merged, currentRatio) : merged);
  };

  // ----- Gestos do palco das ferramentas: arrastar e pinça -----

  const gestureDown = (key: string, clientX: number, clientY: number) => {
    if (viewRef.current !== 'tools' || photoRef.current?.isGif) return;
    const gesture = gestureRef.current ?? {
      pointers: new Map<string, Point>(),
      startPoint: { x: clientX, y: clientY },
      startDx: editRef.current.dx,
      startDy: editRef.current.dy,
      startZoom: editRef.current.zoom,
      pinchDistance: 0,
    };
    gesture.pointers.set(key, { x: clientX, y: clientY });
    if (gesture.pointers.size === 2) {
      const [first, second] = [...gesture.pointers.values()];
      gesture.pinchDistance = distance(first, second);
      gesture.startZoom = editRef.current.zoom;
      gesture.startDx = editRef.current.dx;
      gesture.startDy = editRef.current.dy;
    }
    gestureRef.current = gesture;
  };

  const gestureMove = (key: string, clientX: number, clientY: number) => {
    const gesture = gestureRef.current;
    const currentLayout = layoutRef.current;
    if (!gesture || !currentLayout || !gesture.pointers.has(key)) return;
    gesture.pointers.set(key, { x: clientX, y: clientY });
    if (gesture.pointers.size === 2) {
      const [first, second] = [...gesture.pointers.values()];
      const current = distance(first, second);
      if (gesture.pinchDistance > 0 && current > 0) {
        updateEdit({
          zoom: round2(gesture.startZoom * (current / gesture.pinchDistance)),
        });
      }
      return;
    }
    updateEdit({
      dx:
        gesture.startDx + (clientX - gesture.startPoint.x) / currentLayout.winW,
      dy:
        gesture.startDy + (clientY - gesture.startPoint.y) / currentLayout.winH,
    });
  };

  const gestureEnd = (key: string) => {
    const gesture = gestureRef.current;
    if (!gesture) return;
    gesture.pointers.delete(key);
    if (gesture.pointers.size === 0) {
      gestureRef.current = null;
      return;
    }
    if (gesture.pointers.size === 1) {
      const [remaining] = [...gesture.pointers.values()];
      gesture.startPoint = remaining;
      gesture.startDx = editRef.current.dx;
      gesture.startDy = editRef.current.dy;
      gesture.pinchDistance = 0;
    }
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') return;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Sem captura disponível: o gesto segue pelos eventos.
    }
    gestureDown(`p${event.pointerId}`, event.clientX, event.clientY);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') return;
    gestureMove(`p${event.pointerId}`, event.clientX, event.clientY);
  };

  const endPointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') return;
    gestureEnd(`p${event.pointerId}`);
  };

  // Toque por listeners nativos, como no #1020.
  useEffect(() => {
    const element = stageEl;
    if (!element) return;
    const forEachTouch = (event: TouchEvent, fn: (touch: Touch) => void) => {
      for (let i = 0; i < event.changedTouches.length; i += 1) {
        fn(event.changedTouches[i]);
      }
    };
    const onTouchStart = (event: TouchEvent) => {
      if (viewRef.current !== 'tools') return;
      event.preventDefault();
      forEachTouch(event, (touch) =>
        gestureDown(`t${touch.identifier}`, touch.clientX, touch.clientY),
      );
    };
    const onTouchMove = (event: TouchEvent) => {
      if (viewRef.current !== 'tools') return;
      event.preventDefault();
      forEachTouch(event, (touch) =>
        gestureMove(`t${touch.identifier}`, touch.clientX, touch.clientY),
      );
    };
    const onTouchEnd = (event: TouchEvent) => {
      forEachTouch(event, (touch) => gestureEnd(`t${touch.identifier}`));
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
    // Os núcleos de gesto só leem refs e setState (estáveis).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageEl]);

  // ----- Navegação entre telas -----

  const enterTools = () => {
    setSnapshot(editRef.current);
    setTool('crop');
    setCropTab('zoom');
    setView('tools');
  };

  const cancelTools = () => {
    setPhotoEdit(snapshot);
    setView('main');
  };

  const doneTools = () => setView('main');

  const restoreEdit = () => setPhotoEdit(DEFAULT_EDIT);

  const goTo = (next: number) => {
    gestureRef.current = null;
    setIndex(Math.min(Math.max(next, 0), photos.length - 1));
  };

  const handleAdvance = async () => {
    setBurning(true);
    const burned = new Map<string, BurnResult>();
    for (const item of photos) {
      const itemEdit = edits[item.key] || DEFAULT_EDIT;
      if (item.isGif || !isEdited(itemEdit)) continue;
      const result = await burnAttachEdit(
        item.url,
        itemEdit,
        `foto-${item.key}`,
        item.isPng,
      );
      if (result) burned.set(item.key, result);
    }
    setBurning(false);
    onDone(burned);
  };

  if (!photo) return null;

  const filterCss = composeFilter(edit);

  const sharpStyle = (inStage: boolean): CSSProperties | undefined => {
    if (!layout) return undefined;
    const centerX = inStage ? layout.winX + layout.winW / 2 : layout.winW / 2;
    const centerY = inStage ? layout.winY + layout.winH / 2 : layout.winH / 2;
    return {
      width: layout.imgW,
      height: layout.imgH,
      left: centerX - layout.imgW / 2 + edit.dx * layout.winW,
      top: centerY - layout.imgH / 2 + edit.dy * layout.winH,
      transform: `rotate(${edit.rotation}deg)`,
      filter: filterCss || undefined,
    };
  };

  const dimStyle = (): CSSProperties | undefined => {
    if (!layout) return undefined;
    return {
      width: layout.imgW,
      height: layout.imgH,
      left:
        layout.winX + layout.winW / 2 - layout.imgW / 2 + edit.dx * layout.winW,
      top:
        layout.winY + layout.winH / 2 - layout.imgH / 2 + edit.dy * layout.winH,
      transform: `rotate(${edit.rotation}deg)`,
      filter: `${filterCss} brightness(0.42)`.trim(),
    };
  };

  return createPortal(
    <>
      <Styled.Overlay
        onClick={() => {
          if (view === 'tools') {
            cancelTools();
          } else {
            onClose();
          }
        }}
      />
      <Styled.Container
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Editar fotos"
      >
        {view === 'main' ? (
          <>
            <Styled.TopBar>
              <Styled.TextButton type="button" onClick={onClose}>
                Cancelar
              </Styled.TextButton>
              <Styled.NextButton
                type="button"
                onClick={() => void handleAdvance()}
                disabled={burning}
              >
                {burning ? 'Anexando…' : 'Avançar'}
              </Styled.NextButton>
            </Styled.TopBar>

            <Styled.StageArea ref={setStageEl}>
              {photo.isGif ? (
                <>
                  <Styled.GifStageImg
                    src={photo.url}
                    alt=""
                    draggable={false}
                  />
                  <Styled.GifNote>
                    GIF publica animado, como está.
                  </Styled.GifNote>
                </>
              ) : (
                layout && (
                  <Styled.PreviewBox
                    style={{
                      left: layout.winX,
                      top: layout.winY,
                      width: layout.winW,
                      height: layout.winH,
                    }}
                  >
                    <Styled.StageImg
                      src={photo.url}
                      alt=""
                      draggable={false}
                      style={sharpStyle(false)}
                    />
                  </Styled.PreviewBox>
                )
              )}
            </Styled.StageArea>

            {photos.length > 1 && (
              <Styled.ThumbStrip>
                {photos.map((item, itemIndex) => (
                  <Styled.Thumb
                    key={item.key}
                    type="button"
                    $active={itemIndex === index}
                    aria-label={`Foto ${itemIndex + 1}`}
                    aria-pressed={itemIndex === index}
                    onClick={() => goTo(itemIndex)}
                  >
                    <img src={item.url} alt="" draggable={false} />
                  </Styled.Thumb>
                ))}
              </Styled.ThumbStrip>
            )}

            <Styled.MainBottom>
              <Styled.EditButton
                type="button"
                onClick={enterTools}
                disabled={photo.isGif}
              >
                <FiEdit2 aria-hidden="true" size={17} />
                Editar
              </Styled.EditButton>
              {photos.length > 1 && (
                <Styled.Counter aria-live="polite">
                  {index + 1} de {photos.length}
                </Styled.Counter>
              )}
            </Styled.MainBottom>
          </>
        ) : (
          <>
            <Styled.TopBar>
              <Styled.ToolTitle>{TOOL_TITLES[tool]}</Styled.ToolTitle>
              <Styled.IconButton
                type="button"
                aria-label="Restaurar edição"
                onClick={restoreEdit}
              >
                <FiRotateCcw aria-hidden="true" size={20} />
              </Styled.IconButton>
            </Styled.TopBar>

            <Styled.StageArea
              ref={setStageEl}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={endPointer}
              onPointerCancel={endPointer}
            >
              {layout && (
                <>
                  <Styled.StageImg
                    src={photo.url}
                    alt=""
                    draggable={false}
                    style={dimStyle()}
                  />
                  <Styled.Window
                    style={{
                      left: layout.winX,
                      top: layout.winY,
                      width: layout.winW,
                      height: layout.winH,
                    }}
                  >
                    <Styled.StageImg
                      src={photo.url}
                      alt=""
                      draggable={false}
                      style={sharpStyle(false)}
                    />
                  </Styled.Window>
                </>
              )}
            </Styled.StageArea>

            {tool === 'crop' && (
              <Styled.TabsRow role="group" aria-label="Recortar">
                <Styled.TabButton
                  type="button"
                  $active={cropTab === 'zoom'}
                  aria-pressed={cropTab === 'zoom'}
                  onClick={() => setCropTab('zoom')}
                >
                  Zoom
                </Styled.TabButton>
                <Styled.TabButton
                  type="button"
                  $active={cropTab === 'rotate'}
                  aria-pressed={cropTab === 'rotate'}
                  onClick={() => setCropTab('rotate')}
                >
                  Girar
                </Styled.TabButton>
                <Styled.TabButton
                  type="button"
                  $active={cropTab === 'aspect'}
                  aria-pressed={cropTab === 'aspect'}
                  onClick={() => setCropTab('aspect')}
                >
                  Proporção
                </Styled.TabButton>
              </Styled.TabsRow>
            )}

            <Styled.ControlArea>
              {tool === 'crop' && cropTab === 'zoom' && (
                <Styled.SliderRow>
                  <Styled.StepButton
                    type="button"
                    aria-label="Diminuir zoom"
                    disabled={edit.zoom <= MIN_ZOOM}
                    onClick={() =>
                      updateEdit({ zoom: round2(edit.zoom - 0.1) })
                    }
                  >
                    <FiMinus aria-hidden="true" size={17} />
                  </Styled.StepButton>
                  <Styled.Slider
                    type="range"
                    aria-label="Zoom"
                    min={MIN_ZOOM}
                    max={MAX_ZOOM}
                    step={0.01}
                    value={edit.zoom}
                    onChange={(event) =>
                      updateEdit({ zoom: Number(event.target.value) })
                    }
                  />
                  <Styled.StepButton
                    type="button"
                    aria-label="Aumentar zoom"
                    disabled={edit.zoom >= MAX_ZOOM}
                    onClick={() =>
                      updateEdit({ zoom: round2(edit.zoom + 0.1) })
                    }
                  >
                    <FiPlus aria-hidden="true" size={17} />
                  </Styled.StepButton>
                  <Styled.ZoomValue>{edit.zoom.toFixed(1)}x</Styled.ZoomValue>
                </Styled.SliderRow>
              )}

              {tool === 'crop' && cropTab === 'rotate' && (
                <Styled.PillRow>
                  <Styled.PillButton
                    type="button"
                    onClick={() =>
                      updateEdit({ rotation: (edit.rotation + 270) % 360 })
                    }
                  >
                    <FiRotateCcw aria-hidden="true" size={16} />
                    Girar −90°
                  </Styled.PillButton>
                  <Styled.PillButton
                    type="button"
                    onClick={() =>
                      updateEdit({ rotation: (edit.rotation + 90) % 360 })
                    }
                  >
                    <FiRotateCw aria-hidden="true" size={16} />
                    Girar +90°
                  </Styled.PillButton>
                </Styled.PillRow>
              )}

              {tool === 'crop' && cropTab === 'aspect' && (
                <Styled.PillRow>
                  <Styled.PillButton
                    type="button"
                    $active={edit.aspect === 'original'}
                    aria-pressed={edit.aspect === 'original'}
                    onClick={() => updateEdit({ aspect: 'original' })}
                  >
                    Original
                  </Styled.PillButton>
                  <Styled.PillButton
                    type="button"
                    $active={edit.aspect === 'square'}
                    aria-pressed={edit.aspect === 'square'}
                    onClick={() => updateEdit({ aspect: 'square' })}
                  >
                    1:1
                  </Styled.PillButton>
                </Styled.PillRow>
              )}

              {tool === 'adjust' && (
                <Styled.AdjustList>
                  {(
                    [
                      ['brightness', 'Brilho'],
                      ['contrast', 'Contraste'],
                      ['saturation', 'Saturação'],
                    ] as const
                  ).map(([field, label]) => (
                    <Styled.AdjustRow key={field}>
                      <span>{label}</span>
                      <Styled.Slider
                        type="range"
                        aria-label={label}
                        min={-50}
                        max={50}
                        step={1}
                        value={edit[field]}
                        onChange={(event) =>
                          updateEdit({ [field]: Number(event.target.value) })
                        }
                      />
                      <Styled.AdjustValue>{edit[field]}</Styled.AdjustValue>
                    </Styled.AdjustRow>
                  ))}
                </Styled.AdjustList>
              )}

              {tool === 'filters' && (
                <Styled.FilterRow>
                  {FILTER_PRESETS.map((preset) => (
                    <Styled.FilterItem
                      key={preset.id}
                      type="button"
                      $active={edit.filter === preset.id}
                      aria-pressed={edit.filter === preset.id}
                      onClick={() =>
                        updateEdit({ filter: preset.id as FilterId })
                      }
                    >
                      <Styled.FilterThumb $active={edit.filter === preset.id}>
                        <img
                          src={photo.url}
                          alt=""
                          draggable={false}
                          style={
                            preset.css ? { filter: preset.css } : undefined
                          }
                        />
                      </Styled.FilterThumb>
                      {preset.label}
                    </Styled.FilterItem>
                  ))}
                </Styled.FilterRow>
              )}
            </Styled.ControlArea>

            <Styled.ToolsBottom>
              <Styled.TextButton type="button" onClick={cancelTools}>
                Cancelar
              </Styled.TextButton>
              <Styled.ToolIcons>
                <Styled.ToolIconButton
                  type="button"
                  $active={tool === 'crop'}
                  aria-label="Recortar"
                  aria-pressed={tool === 'crop'}
                  onClick={() => setTool('crop')}
                >
                  <FiCrop aria-hidden="true" size={20} />
                </Styled.ToolIconButton>
                <Styled.ToolIconButton
                  type="button"
                  $active={tool === 'adjust'}
                  aria-label="Ajustes"
                  aria-pressed={tool === 'adjust'}
                  onClick={() => setTool('adjust')}
                >
                  <FiSliders aria-hidden="true" size={20} />
                </Styled.ToolIconButton>
                <Styled.ToolIconButton
                  type="button"
                  $active={tool === 'filters'}
                  aria-label="Filtros"
                  aria-pressed={tool === 'filters'}
                  onClick={() => setTool('filters')}
                >
                  <FiDroplet aria-hidden="true" size={20} />
                </Styled.ToolIconButton>
              </Styled.ToolIcons>
              <Styled.DoneButton type="button" onClick={doneTools}>
                Concluído
              </Styled.DoneButton>
            </Styled.ToolsBottom>
          </>
        )}
      </Styled.Container>
    </>,
    document.body,
  );
};
