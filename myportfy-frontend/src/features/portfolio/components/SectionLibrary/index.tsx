import { useMemo, useState, type DragEvent } from "react";
import { FaGripVertical, FaPlus, FaSearch } from "react-icons/fa";

import {
  LIBRARY_CATEGORIES,
  PRESET_DRAG_TYPE,
  searchPresets,
  type LibraryCategory,
  type SectionPreset,
} from "../../library";
import * as Styled from "./styles";

type SectionLibraryProps = {
  /** Adiciona a seção pronta (clique, alternativa ao arrastar). */
  onAdd: (preset: SectionPreset) => void;
  /** Motivo para o preset estar indisponível, ou null se pode adicionar. */
  disabledReason: (preset: SectionPreset) => string | null;
};

/**
 * Biblioteca de seções prontas: categorias, busca e miniatura em
 * wireframe de cada preset. Arrastar para a página ou clicar em
 * adicionar (mobile/teclado). Carregada sob demanda pelo editor —
 * quem só visita o portfólio não baixa este código.
 */
export const SectionLibrary = ({ onAdd, disabledReason }: SectionLibraryProps) => {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<LibraryCategory | null>(null);

  const presets = useMemo(() => {
    const found = searchPresets(query);
    return category
      ? found.filter((preset) => preset.category === category)
      : found;
  }, [query, category]);

  const onDragStart = (preset: SectionPreset) => (event: DragEvent) => {
    event.dataTransfer.setData(PRESET_DRAG_TYPE, preset.id);
    event.dataTransfer.setData("text/plain", preset.id);
    event.dataTransfer.effectAllowed = "copy";
  };

  return (
    <Styled.Library aria-label="Biblioteca de seções prontas">
      <Styled.Search>
        <FaSearch aria-hidden="true" />
        <input
          type="search"
          aria-label="Buscar seção pronta"
          placeholder="Buscar seção..."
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
        Arraste para a página ou toque em adicionar. O conteúdo de exemplo é
        editável e herda as cores e fontes do seu portfólio.
      </Styled.Hint>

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
                onDragStart={onDragStart(preset)}
                aria-label={`${preset.name}: ${preset.description}`}
              >
                <Styled.Preview aria-hidden="true" data-preview={preset.preview}>
                  <span />
                  <span />
                  <span />
                  <span />
                </Styled.Preview>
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
                <FaGripVertical aria-hidden="true" className="grip" />
              </Styled.PresetCard>
            );
          })}
        </Styled.PresetList>
      )}
    </Styled.Library>
  );
};

export default SectionLibrary;
