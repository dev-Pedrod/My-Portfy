import { useState } from 'react';
import { FaCheck, FaMagic } from 'react-icons/fa';

import { DEFAULT_BUILDER_CONFIG } from '../../lib/avatarBuilder';
import {
  PERSONAS,
  defaultAvatarSrc,
  isCustomAvatar,
  personaGroup,
  type AvatarSelection,
  type PersonaGroup,
} from '../../lib/personas';
import { useThemeMode } from '../styles/theme-mode';
import { AvatarBuilder } from './AvatarBuilder';
import * as Styled from './styles';

type AvatarLibraryProps = {
  /** Escolha atual: avatar do pacote, montado ou o padrão. */
  value: AvatarSelection;
  onSelect: (selection: AvatarSelection) => void;
};

type AvatarFilter = PersonaGroup | 'all';

const FILTERS: readonly { key: AvatarFilter; label: string }[] = [
  { key: 'all', label: 'Todos' },
  { key: 'f', label: 'Feminino' },
  { key: 'm', label: 'Masculino' },
];

/**
 * Biblioteca de avatares: a bolinha padrão primeiro e os 24
 * avatares do pacote Personas misturados, os mesmos para todo
 * mundo. As abas no topo, no padrão das abas do feed, filtram a
 * exibição por gênero (o padrão é "Todos" e a bolinha aparece em
 * qualquer filtro); filtrar é só um recorte de exibição, ninguém
 * perde acesso a avatar nenhum. O crédito no rodapé é exigência
 * da licença CC BY 4.0 do pacote.
 *
 * Além da galeria, o botão "Montar meu avatar" troca a área pelo
 * montador: a pessoa combina as peças do pacote e usa o avatar
 * montado como escolha, no lugar de um pronto.
 */
export const AvatarLibrary = ({ value, onSelect }: AvatarLibraryProps) => {
  const { resolved } = useThemeMode();
  const padraoSrc = defaultAvatarSrc(resolved === 'dark');
  const [filter, setFilter] = useState<AvatarFilter>('all');
  const [mode, setMode] = useState<'gallery' | 'builder'>('gallery');
  const custom = isCustomAvatar(value);

  const visible = PERSONAS.map((persona, index) => ({
    persona,
    index,
  })).filter(
    ({ persona }) => filter === 'all' || personaGroup(persona.id) === filter,
  );

  if (mode === 'builder') {
    return (
      <Styled.Library>
        <AvatarBuilder
          initial={custom ? value.config : DEFAULT_BUILDER_CONFIG}
          onBack={() => setMode('gallery')}
          onUse={(config) => {
            onSelect({ config });
            setMode('gallery');
          }}
        />
        <Styled.Credit>Avatares: Personas by Draftbit</Styled.Credit>
      </Styled.Library>
    );
  }

  return (
    <Styled.Library>
      <Styled.FilterTabs role="group" aria-label="Filtrar por gênero">
        {FILTERS.map((item) => (
          <Styled.FilterTab
            key={item.key}
            type="button"
            $active={filter === item.key}
            aria-pressed={filter === item.key}
            onClick={() => setFilter(item.key)}
          >
            {item.label}
          </Styled.FilterTab>
        ))}
      </Styled.FilterTabs>
      <Styled.BuildButton
        type="button"
        $active={custom}
        onClick={() => setMode('builder')}
      >
        <FaMagic aria-hidden="true" />
        Montar meu avatar
        {custom && <FaCheck aria-hidden="true" />}
      </Styled.BuildButton>
      <Styled.Grid
        key={filter}
        role="radiogroup"
        aria-label="Biblioteca de avatares"
      >
        <Styled.Option
          type="button"
          role="radio"
          aria-checked={value === null}
          aria-label="Avatar padrão"
          onClick={() => onSelect(null)}
        >
          <Styled.Circle
            $selected={value === null}
            data-selected={value === null}
          >
            <img src={padraoSrc} alt="" aria-hidden="true" />
            {value === null && (
              <Styled.CheckBadge aria-hidden="true">
                <FaCheck />
              </Styled.CheckBadge>
            )}
          </Styled.Circle>
          <Styled.OptionLabel>Padrão</Styled.OptionLabel>
        </Styled.Option>
        {visible.map(({ persona, index }) => {
          const selected = value === persona.id;
          return (
            <Styled.Option
              key={persona.id}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={`Avatar ${index + 1}`}
              onClick={() => onSelect(persona.id)}
            >
              <Styled.Circle $selected={selected} data-selected={selected}>
                <img src={persona.src} alt="" aria-hidden="true" />
                {selected && (
                  <Styled.CheckBadge aria-hidden="true">
                    <FaCheck />
                  </Styled.CheckBadge>
                )}
              </Styled.Circle>
            </Styled.Option>
          );
        })}
      </Styled.Grid>
      <Styled.Credit>Avatares: Personas by Draftbit</Styled.Credit>
    </Styled.Library>
  );
};
