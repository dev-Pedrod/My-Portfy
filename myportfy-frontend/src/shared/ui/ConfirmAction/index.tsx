import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FiInfo, FiTrash2 } from 'react-icons/fi';

import { useDialogFocus } from '../useDialogFocus';
import * as Styled from './styles';

type ConfirmActionProps = {
  isOpen: boolean;
  toggle: () => void;
  confirmAction: () => void | Promise<void>;
  actionTitle: string;
  errors: string | null;
  /**
   * Tom declarado por quem chama (#701), sem inferência pelo
   * título: `danger` para o destrutivo (excluir, remover),
   * `neutral` para o resto (descartar, sair). Define ícone,
   * descrição padrão e a cor do Confirmar.
   */
  tone?: 'danger' | 'neutral';
  /** Linha sob o título; no `danger` o padrão é o aviso de irreversível. */
  description?: string;
};

export const ConfirmAction = ({
  isOpen,
  toggle,
  confirmAction,
  actionTitle,
  errors,
  tone = 'neutral',
  description,
}: ConfirmActionProps) => {
  // Enquanto a ação confirmada não termina, o diálogo mostra o
  // envio e ignora novas ativações: confirmar duas vezes não pode
  // disparar a ação (ex.: excluir) em dobro, e fechar no meio não
  // é possível (#698, mantido no redesign da #701).
  const [pending, setPending] = useState(false);
  const pendingRef = useRef(false);

  const safeToggle = useCallback(() => {
    if (!pendingRef.current) toggle();
  }, [toggle]);
  const dialogRef = useDialogFocus<HTMLDivElement>(safeToggle, isOpen);

  useEffect(() => {
    if (!isOpen) {
      pendingRef.current = false;
      setPending(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const closeOnOutsideClick = (event: MouseEvent) => {
      const modal = dialogRef.current;
      if (
        event.target instanceof HTMLElement &&
        modal !== null &&
        !modal.contains(event.target)
      ) {
        safeToggle();
      }
    };
    document.addEventListener('mouseup', closeOnOutsideClick);
    return () => document.removeEventListener('mouseup', closeOnOutsideClick);
  }, [isOpen, safeToggle, dialogRef]);

  const runConfirm = async () => {
    if (pendingRef.current) return;
    pendingRef.current = true;
    setPending(true);
    try {
      await confirmAction();
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  };

  if (!isOpen) {
    return null;
  }

  const descriptionText =
    description ??
    (tone === 'danger'
      ? 'Essa ação não pode ser desfeita.'
      : 'Você tem certeza disso?');

  return createPortal(
    <>
      <Styled.Overlay />
      <Styled.ContainerModal
        ref={dialogRef}
        id="modal"
        role="alertdialog"
        aria-modal="true"
        aria-label="Confirmar ação"
      >
        <Styled.Handle aria-hidden="true" />
        <Styled.IconBadge $tone={tone} aria-hidden="true">
          {tone === 'danger' ? <FiTrash2 /> : <FiInfo />}
        </Styled.IconBadge>
        <Styled.Title>{actionTitle}</Styled.Title>
        <Styled.Description>{descriptionText}</Styled.Description>
        <Styled.Actions>
          <Styled.CancelButton
            type="button"
            onClick={safeToggle}
            disabled={pending}
            aria-disabled={pending}
          >
            Cancelar
          </Styled.CancelButton>
          <Styled.ConfirmButton
            type="button"
            $tone={tone}
            onClick={() => void runConfirm()}
            disabled={pending}
            aria-disabled={pending}
          >
            {pending ? (
              <>
                <Styled.Spinner role="status" aria-label="Aguarde" />
                Confirmando…
              </>
            ) : (
              'Confirmar'
            )}
          </Styled.ConfirmButton>
        </Styled.Actions>
        {errors && (
          <Styled.ErrorMessage role="alert">{errors}</Styled.ErrorMessage>
        )}
      </Styled.ContainerModal>
    </>,
    document.body,
  );
};
