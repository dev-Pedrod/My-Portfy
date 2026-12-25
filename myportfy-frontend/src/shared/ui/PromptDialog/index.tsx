import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { TextComponent } from '../TextComponent';
import { useDialogFocus } from '../useDialogFocus';
import * as Styled from './styles';

type PromptDialogProps = {
  isOpen: boolean;
  /** Título do diálogo (cabeçalho e aria-label). */
  title: string;
  /** Rótulo do campo de texto. */
  label: string;
  /** Valor inicial ao abrir (ex.: o título atual da seção). */
  initialValue: string;
  /** Texto do botão de confirmar. */
  confirmLabel: string;
  /** Erro externo (ex.: a API recusou) exibido no rodapé do cartão. */
  errors?: string | null;
  onConfirm: (value: string) => void | Promise<void>;
  onCancel: () => void;
};

/**
 * Diálogo de entrada do produto (#653): pede um texto curto num
 * cartão do padrão visual do ConfirmAction — é o substituto do
 * `window.prompt` (popup nativo é proibido no produto). Reutilizável
 * por qualquer fluxo que precise de um nome/rótulo curto.
 *
 * Confirmar com o campo vazio (só espaços) não chama `onConfirm`;
 * enquanto a confirmação roda, o diálogo trava (sem fechar nem
 * confirmar de novo), como no ConfirmAction.
 */
export const PromptDialog = ({
  isOpen,
  title,
  label,
  initialValue,
  confirmLabel,
  errors,
  onConfirm,
  onCancel,
}: PromptDialogProps) => {
  const [value, setValue] = useState(initialValue);
  const [pending, setPending] = useState(false);
  const pendingRef = useRef(false);

  useEffect(() => {
    if (isOpen) {
      setValue(initialValue);
      pendingRef.current = false;
      setPending(false);
    }
  }, [isOpen, initialValue]);

  const safeCancel = () => {
    if (!pendingRef.current) onCancel();
  };
  const dialogRef = useDialogFocus<HTMLDivElement>(safeCancel, isOpen);

  useEffect(() => {
    if (!isOpen) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      const modal = document.getElementById('prompt-dialog');
      if (
        event.target instanceof HTMLElement &&
        modal !== null &&
        !modal.contains(event.target)
      ) {
        safeCancel();
      }
    };
    document.addEventListener('mouseup', closeOnOutsideClick);
    return () => document.removeEventListener('mouseup', closeOnOutsideClick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) return null;

  const trimmed = value.trim();
  const runConfirm = async () => {
    if (pendingRef.current || !trimmed) return;
    pendingRef.current = true;
    setPending(true);
    try {
      await onConfirm(trimmed);
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  };

  return createPortal(
    <>
      <Styled.Overlay />
      <Styled.ContainerModal
        ref={dialogRef}
        id="prompt-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <Styled.Header>
          <TextComponent>{title}</TextComponent>
          <Styled.HeaderBtn
            type="button"
            aria-label="Fechar"
            onClick={safeCancel}
            disabled={pending}
          >
            <Styled.CloseIcon />
          </Styled.HeaderBtn>
        </Styled.Header>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void runConfirm();
          }}
        >
          <Styled.Body>
            <Styled.Label htmlFor="prompt-dialog-input">{label}</Styled.Label>
            <Styled.Input
              id="prompt-dialog-input"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              disabled={pending}
              maxLength={80}
            />
          </Styled.Body>
          <Styled.Footer>
            <Styled.CancelButton
              type="button"
              onClick={safeCancel}
              disabled={pending}
            >
              Cancelar
            </Styled.CancelButton>
            <Styled.ConfirmButton type="submit" disabled={pending || !trimmed}>
              {pending ? (
                <Styled.Spinner role="status" aria-label="Aguarde" />
              ) : (
                confirmLabel
              )}
            </Styled.ConfirmButton>
          </Styled.Footer>
          {errors && (
            <Styled.ErrorMessage role="alert">{errors}</Styled.ErrorMessage>
          )}
        </form>
      </Styled.ContainerModal>
    </>,
    document.body,
  );
};
