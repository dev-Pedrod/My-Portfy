import { useState } from 'react';
import { FaCheck, FaMagic } from 'react-icons/fa';

import {
  DEFAULT_BUILDER_CONFIG,
  builderAvatarSrc,
} from '../../lib/avatarBuilder';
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
  /**
   * Com confirmação (#1166): clicar só marca a escolha e o botão
   * "Usar este avatar" aplica. Sem ela, o clique aplica na hora
   * (cadastro, onde a escolha só vale ao concluir o formulário).
   */
  confirmBeforeApply?: boolean;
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
 * montado como escolha, no lugar de um pronto. Com um montado
 * escolhido, a grade mostra a prévia dele como item próprio,
 * para a pessoa ver o que está usando (#1166).
 */
export const AvatarLibrary = ({
  value,
  onSelect,
  confirmBeforeApply = false,
}: AvatarLibraryProps) => {
  const { resolved } = useThemeMode();
  const padraoSrc = defaultAvatarSrc(resolved === 'dark');
  const [filter, setFilter] = useState<AvatarFilter>('all');
  const [mode, setMode] = useState<'gallery' | 'builder'>('gallery');
  // Escolha marcada, ainda não aplicada (só no modo com confirmação).
  const [pending, setPending] = useState<AvatarSelection>(value);
  const shown = confirmBeforeApply ? pending : value;
  const custom = isCustomAvatar(shown);

  const choose = (selection: AvatarSelection) => {
    if (confirmBeforeApply) {
      setPending(selection);
    } else {
      onSelect(selection);
    }
  };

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
          initial={custom ? shown.config : DEFAULT_BUILDER_CONFIG}
          onBack={() => setMode('gallery')}
          onUse={(config) => {
            choose({ config });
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
          aria-checked={shown === null}
          aria-label="Avatar padrão"
          onClick={() => choose(null)}
        >
          <Styled.Circle
            $selected={shown === null}
            data-selected={shown === null}
          >
            <img src={padraoSrc} alt="" aria-hidden="true" />
            {shown === null && (
              <Styled.CheckBadge aria-hidden="true">
                <FaCheck />
              </Styled.CheckBadge>
            )}
          </Styled.Circle>
          <Styled.OptionLabel>Padrão</Styled.OptionLabel>
        </Styled.Option>
        {custom && (
          <Styled.Option
            type="button"
            role="radio"
            aria-checked={true}
            aria-label="Avatar montado"
            onClick={() => setMode('builder')}
          >
            <Styled.Circle $selected={true} data-selected={true}>
              <img
                src={builderAvatarSrc(shown.config)}
                alt=""
                aria-hidden="true"
              />
              <Styled.CheckBadge aria-hidden="true">
                <FaCheck />
              </Styled.CheckBadge>
            </Styled.Circle>
            <Styled.OptionLabel>Montado</Styled.OptionLabel>
          </Styled.Option>
        )}
        {visible.map(({ persona, index }) => {
          const selected = shown === persona.id;
          return (
            <Styled.Option
              key={persona.id}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={`Avatar ${index + 1}`}
              onClick={() => choose(persona.id)}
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
      {confirmBeforeApply && (
        <Styled.UseButton
          type="button"
          disabled={pending === value}
          onClick={() => onSelect(pending)}
        >
          Usar este avatar
        </Styled.UseButton>
      )}
      <Styled.Credit>Avatares: Personas by Draftbit</Styled.Credit>
    </Styled.Library>
  );
};
