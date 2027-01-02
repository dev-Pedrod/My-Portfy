import {
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type PointerEvent,
} from 'react';
import { FaGripVertical, FaPlus, FaSearch, FaTrashAlt } from 'react-icons/fa';

import type { MyPreset } from '../../api/portfolio';
import {
  BLOCK_DRAG_TYPE,
  BLOCK_PRESETS,
  LIBRARY_CATEGORIES,
  PRESET_DRAG_TYPE,
  searchPresets,
  type BlockPreset,
  type LibraryCategory,
  type SectionPreset,
} from '../../library';
import type { PortfolioSection } from '../../types';
import * as Styled from './styles';

type SectionLibraryProps = {
  onAdd: (preset: SectionPreset) => void;
  disabledReason: (preset: SectionPreset) => string | null;
  /** Adiciona bloco interno na seção ativa (clique/toque simples). */
  onAddBlock?: (block: BlockPreset) => void;
  myPresets?: MyPreset[];
  onAddMyPreset?: (preset: MyPreset) => void;
  onDeleteMyPreset?: (preset: MyPreset) => void;
  /** Soltou arrastando por toque: pai resolve a posição pelo ponto. */
  onTouchDrop?: (
    kind: 'preset' | 'block' | 'my-preset',
    id: string,
    x: number,
    y: number,
  ) => void;
};

/**
 * Miniatura real e leve: renderiza título, texto e itens do próprio
 * preset em escala reduzida no cliente — sem imagem, sem servidor.
 */
const SectionThumb = ({ section }: { section: PortfolioSection }) => (
  <Styled.Thumb aria-hidden="true">
    <strong>{section.title || 'Seção'}</strong>
    {section.text && <p>{section.text}</p>}
    {section.items.slice(0, 3).map((item, index) => (
      <span key={index}>{item.title || item.description || 'Item'}</span>
    ))}
  </Styled.Thumb>
);

export const SectionLibrary = ({
  onAdd,
  disabledReason,
  onAddBlock,
  myPresets = [],
  onAddMyPreset,
  onDeleteMyPreset,
  onTouchDrop,
}: SectionLibraryProps) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<LibraryCategory | null>(null);
  const touchDrag = useRef<{
    kind: 'preset' | 'block' | 'my-preset';
    id: string;
  } | null>(null);

  const presets = useMemo(() => {
    const found = searchPresets(query);
    return category ? found.filter((p) => p.category === category) : found;
  }, [query, category]);

  const term = query.trim().toLowerCase();
  const blocks = BLOCK_PRESETS.filter(
    (b) => !term || `${b.name} ${b.description}`.toLowerCase().includes(term),
  );
  const mine = myPresets.filter(
    (p) => !term || p.name.toLowerCase().includes(term),
  );

  const dragStart = (type: string, id: string) => (event: DragEvent) => {
    event.dataTransfer.setData(type, id);
    event.dataTransfer.setData('text/plain', id);
    event.dataTransfer.effectAllowed = 'copy';
  };

  // Arrastar por toque: pointer events no grip (touch-action none),
  // soltando sobre a página o pai decide a posição. Toque simples no
  // botão + continua sendo a alternativa sempre disponível.
  const touchProps = (kind: 'preset' | 'block' | 'my-preset', id: string) => ({
    onPointerDown: (event: PointerEvent) => {
      if (event.pointerType === 'mouse') return;
      touchDrag.current = { kind, id };
      (event.target as HTMLElement).setPointerCapture?.(event.pointerId);
    },
    onPointerUp: (event: PointerEvent) => {
      const drag = touchDrag.current;
      touchDrag.current = null;
      if (drag && event.pointerType !== 'mouse') {
        onTouchDrop?.(drag.kind, drag.id, event.clientX, event.clientY);
      }
    },
    onPointerCancel: () => {
      touchDrag.current = null;
    },
  });

  return (
    <Styled.Library aria-label="Biblioteca de seções prontas">
      <Styled.Search>
        <FaSearch aria-hidden="true" />
        <input
          type="search"
          aria-label="Buscar seção pronta"
          placeholder="Buscar seção, bloco ou preset..."
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </Styled.Search>

      <Styled.Categories aria-label="Categorias da biblioteca">
        <button
          type="button"
          aria-pressed={category === null}
          onClick={() => setCategory(null)}
        >
          Todas
        </button>
        {LIBRARY_CATEGORIES.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={category === name}
            onClick={() => setCategory(category === name ? null : name)}
          >
            {name}
          </button>
        ))}
      </Styled.Categories>

      <Styled.Hint>
        Arraste para a página ou toque em adicionar. Blocos entram na seção
        selecionada. O conteúdo de exemplo é editável e herda as cores e fontes
        do seu portfólio.
      </Styled.Hint>

      {mine.length > 0 && (
        <>
          <Styled.GroupTitle>Meus presets</Styled.GroupTitle>
          <Styled.PresetList>
            {mine.map((preset) => (
              <Styled.PresetCard
                key={preset.publicId}
                draggable
                onDragStart={dragStart(
                  PRESET_DRAG_TYPE,
                  `mine:${preset.publicId}`,
                )}
                aria-label={`Preset próprio ${preset.name}`}
              >
                <SectionThumb section={preset.section} />
                <Styled.PresetInfo>
                  <strong>{preset.name}</strong>
                  <small>Meu preset</small>
                  <p>{preset.section.title || 'Seção salva por você'}</p>
                </Styled.PresetInfo>
                <Styled.AddButton
                  type="button"
                  aria-label={`Adicionar preset ${preset.name}`}
                  onClick={() => onAddMyPreset?.(preset)}
                >
                  <FaPlus aria-hidden="true" />
                </Styled.AddButton>
                <Styled.AddButton
                  type="button"
                  aria-label={`Remover preset ${preset.name}`}
                  onClick={() => onDeleteMyPreset?.(preset)}
                >
                  <FaTrashAlt aria-hidden="true" />
                </Styled.AddButton>
                <span
                  className="grip touch-grip"
                  {...touchProps('my-preset', String(preset.publicId))}
                >
                  <FaGripVertical aria-hidden="true" />
                </span>
              </Styled.PresetCard>
            ))}
          </Styled.PresetList>
        </>
      )}

      <Styled.GroupTitle>Blocos da seção</Styled.GroupTitle>
      {blocks.length === 0 ? (
        <Styled.Empty>Nenhum bloco encontrado para essa busca.</Styled.Empty>
      ) : (
        <Styled.PresetList>
          {blocks.map((block) => (
            <Styled.PresetCard
              key={block.id}
              draggable
              onDragStart={dragStart(BLOCK_DRAG_TYPE, block.id)}
              aria-label={`${block.name}: ${block.description}`}
            >
              <Styled.Thumb aria-hidden="true" data-block={block.kind}>
                <strong>{block.name}</strong>
                <p>{block.description}</p>
              </Styled.Thumb>
              <Styled.PresetInfo>
                <strong>{block.name}</strong>
                <small>Bloco</small>
                <p>{block.description}</p>
              </Styled.PresetInfo>
              <Styled.AddButton
                type="button"
                aria-label={`Adicionar bloco ${block.name} na seção selecionada`}
                onClick={() => onAddBlock?.(block)}
              >
                <FaPlus aria-hidden="true" />
              </Styled.AddButton>
              <span
                className="grip touch-grip"
                {...touchProps('block', block.id)}
              >
                <FaGripVertical aria-hidden="true" />
              </span>
            </Styled.PresetCard>
          ))}
        </Styled.PresetList>
      )}

      <Styled.GroupTitle>Seções prontas</Styled.GroupTitle>
      {presets.length === 0 ? (
        <Styled.Empty>Nenhuma seção encontrada para essa busca.</Styled.Empty>
      ) : (
        <Styled.PresetList>
          {presets.map((preset) => {
            const reason = disabledReason(preset);
            return (
              <Styled.PresetCard
                key={preset.id}
                $disabled={reason !== null}
                draggable={reason === null}
                onDragStart={dragStart(PRESET_DRAG_TYPE, preset.id)}
                aria-label={`${preset.name}: ${preset.description}`}
              >
                <SectionThumb section={preset.build()} />
                <Styled.PresetInfo>
                  <strong>{preset.name}</strong>
                  <small>{preset.category}</small>
                  <p>{preset.description}</p>
                  {reason && <em>{reason}</em>}
                </Styled.PresetInfo>
                <Styled.AddButton
                  type="button"
                  disabled={reason !== null}
                  aria-label={`Adicionar seção ${preset.name}`}
                  onClick={() => onAdd(preset)}
                >
                  <FaPlus aria-hidden="true" />
                </Styled.AddButton>
                <span
                  className="grip touch-grip"
                  {...touchProps('preset', preset.id)}
                >
                  <FaGripVertical aria-hidden="true" />
                </span>
              </Styled.PresetCard>
            );
          })}
        </Styled.PresetList>
      )}
    </Styled.Library>
  );
};

export default SectionLibrary;
