import { useCallback, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { FiCheck, FiEye, FiEyeOff } from 'react-icons/fi';

import { useDialogFocus } from '../../../../shared/ui/useDialogFocus';
import type { ViewCountVisibility } from '../../types/post';
import * as Styled from './styles';

/** Escolha do post: `null` segue o padrão da conta do autor (#853). */
export type ViewVisibilityValue = ViewCountVisibility | null;

type ViewVisibilityPanelProps = {
  isOpen: boolean;
  /** Override atual do post (`null` = segue o padrão da conta). */
  value: ViewVisibilityValue;
  /** Padrão da conta do autor, para explicar a opção "seguir". */
  accountDefault: ViewCountVisibility;
  /** Salvamento em andamento (painel do post aplica na hora). */
  pending?: boolean;
  /** Erro do salvamento imediato, exibido dentro do painel. */
  error?: string | null;
  onSelect: (value: ViewVisibilityValue) => void;
  onClose: () => void;
};

type Option = {
  value: ViewVisibilityValue;
  label: string;
  hint: string;
};

/**
 * Painel de visibilidade do contador de visualizações (#853): o
 * mesmo controle de três estados no painel do post do autor
 * (aplicação imediata) e no editor (salva junto do post). Casca do
 * ConfirmAction: cartão no desktop, folha de baixo no celular.
 */
export const ViewVisibilityPanel = ({
  isOpen,
  value,
  accountDefault,
  pending = false,
  error = null,
  onSelect,
  onClose,
}: ViewVisibilityPanelProps) => {
  const pendingRef = useRef(false);
  pendingRef.current = pending;

  // Salvando, o painel não fecha: fechar no meio deixaria a
  // aplicação sem confirmação visual (mesma guarda do ConfirmAction).
  const safeClose = useCallback(() => {
    if (!pendingRef.current) onClose();
  }, [onClose]);
  const dialogRef = useDialogFocus<HTMLDivElement>(safeClose, isOpen);

  useEffect(() => {
    if (!isOpen) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      const modal = dialogRef.current;
      if (
        event.target instanceof HTMLElement &&
        modal !== null &&
        !modal.contains(event.target)
      ) {
        safeClose();
      }
    };
    document.addEventListener('mouseup', closeOnOutsideClick);
    return () => document.removeEventListener('mouseup', closeOnOutsideClick);
  }, [isOpen, safeClose, dialogRef]);

  if (!isOpen) return null;

  const effective: ViewCountVisibility = value ?? accountDefault;
  const options: Option[] = [
    {
      value: null,
      label: 'Seguir o padrão da conta',
      hint:
        accountDefault === 'PUBLIC'
          ? 'Hoje, o padrão da conta mostra o contador para todos.'
          : 'Hoje, o padrão da conta mostra o contador só para você.',
    },
    {
      value: 'PUBLIC',
      label: 'Mostrar neste post',
      hint: 'Todos veem o contador nesta publicação.',
    },
    {
      value: 'ONLY_AUTHOR',
      label: 'Ocultar neste post',
      hint: 'Só você vê o contador nesta publicação.',
    },
  ];

  return createPortal(
    <>
      <Styled.Overlay />
      <Styled.ContainerModal
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Visibilidade das visualizações"
        aria-busy={pending || undefined}
      >
        <Styled.Handle aria-hidden="true" />
        <Styled.Header>
          <Styled.IconBadge aria-hidden="true">
            {effective === 'PUBLIC' ? <FiEye /> : <FiEyeOff />}
          </Styled.IconBadge>
          <div>
            <Styled.Title>
              Visualizações: {effective === 'PUBLIC' ? 'todos' : 'só você'}
            </Styled.Title>
            <Styled.Description>
              Quem pode ver quantas pessoas visualizaram esta publicação.
            </Styled.Description>
          </div>
        </Styled.Header>
        <Styled.Options
          role="radiogroup"
          aria-label="Visibilidade do contador nesta publicação"
        >
          {options.map((option) => {
            const selected = option.value === value;
            return (
              <Styled.Option
                key={option.label}
                type="button"
                role="radio"
                aria-checked={selected}
                $selected={selected}
                disabled={pending}
                onClick={() => onSelect(option.value)}
              >
                <Styled.OptionTexts>
                  <Styled.OptionLabel>{option.label}</Styled.OptionLabel>
                  <Styled.OptionHint>{option.hint}</Styled.OptionHint>
                </Styled.OptionTexts>
                <Styled.OptionCheck $selected={selected} aria-hidden="true">
                  <FiCheck />
                </Styled.OptionCheck>
              </Styled.Option>
            );
          })}
        </Styled.Options>
        {error && (
          <Styled.ErrorMessage role="alert">{error}</Styled.ErrorMessage>
        )}
        <Styled.CloseRow>
          <Styled.CloseButton type="button" onClick={safeClose}>
            Fechar
          </Styled.CloseButton>
        </Styled.CloseRow>
      </Styled.ContainerModal>
    </>,
    document.body,
  );
};
