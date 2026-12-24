import { useCallback, useEffect, useRef, useState } from 'react';
import { useDialogFocus } from '../useDialogFocus';
import { createPortal } from 'react-dom';

import { TextComponent } from '../TextComponent';
import * as Styled from './styles';

type ConfirmActionProps = {
  isOpen: boolean;
  toggle: () => void;
  confirmAction: () => void | Promise<void>;
  actionTitle: string;
  errors: string | null;
};

export const ConfirmAction = ({
  isOpen,
  toggle,
  confirmAction,
  actionTitle,
  errors,
}: ConfirmActionProps) => {
  // Enquanto a ação confirmada não termina, o diálogo mostra o envio
  // e ignora novas ativações: confirmar duas vezes não pode disparar
  // a ação (ex.: excluir) em dobro, e fechar no meio não é possível.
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
      const modal = document.getElementById('modal');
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
  }, [isOpen, safeToggle]);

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
        <Styled.Header>
          <TextComponent>Confirmar ação</TextComponent>
          <Styled.HeaderBtn
            type="button"
            aria-label="Fechar"
            onClick={safeToggle}
            disabled={pending}
          >
            <Styled.CloseIcon />
          </Styled.HeaderBtn>
        </Styled.Header>

        <Styled.TopDiv>
          <TextComponent>{actionTitle}</TextComponent>
        </Styled.TopDiv>

        <Styled.Footer>
          <Styled.Texts>Você tem certeza disso?</Styled.Texts>
          <Styled.Cancel
            role="button"
            tabIndex={pending ? -1 : 0}
            aria-label="Cancelar"
            aria-disabled={pending}
            $disabled={pending}
            onClick={safeToggle}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                safeToggle();
              }
            }}
          />
          {pending ? (
            <Styled.Spinner role="status" aria-label="Aguarde" />
          ) : (
            <Styled.Confirm
              role="button"
              tabIndex={0}
              aria-label="Confirmar"
              onClick={() => void runConfirm()}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  void runConfirm();
                }
              }}
            />
          )}
        </Styled.Footer>
        {errors && (
          <Styled.ErrorMessage role="alert">{errors}</Styled.ErrorMessage>
        )}
      </Styled.ContainerModal>
    </>,
    document.body,
  );
};
