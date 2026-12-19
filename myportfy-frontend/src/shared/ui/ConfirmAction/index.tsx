import { useEffect } from "react";
import { createPortal } from "react-dom";

import { TextComponent } from "../TextComponent";
import * as Styled from "./styles";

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
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const closeOnOutsideClick = (event: MouseEvent) => {
      const modal = document.getElementById("modal");
      if (
        event.target instanceof HTMLElement &&
        modal !== null &&
        !modal.contains(event.target)
      ) {
        toggle();
      }
    };
    document.addEventListener("mouseup", closeOnOutsideClick);
    return () => document.removeEventListener("mouseup", closeOnOutsideClick);
  }, [isOpen, toggle]);

  if (!isOpen) {
    return null;
  }

  return createPortal(
    <>
      <Styled.Overlay />
      <Styled.ContainerModal id="modal" role="alertdialog" aria-modal="true">
        <Styled.Header>
          <TextComponent>Confirmar ação</TextComponent>
          <Styled.HeaderBtn type="button" aria-label="Fechar" onClick={toggle}>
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
            tabIndex={0}
            aria-label="Cancelar"
            onClick={toggle}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                toggle();
              }
            }}
          />
          <Styled.Confirm
            role="button"
            tabIndex={0}
            aria-label="Confirmar"
            onClick={() => void confirmAction()}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                void confirmAction();
              }
            }}
          />
        </Styled.Footer>
        {errors && (
          <Styled.ErrorMessage role="alert">{errors}</Styled.ErrorMessage>
        )}
      </Styled.ContainerModal>
    </>,
    document.body,
  );
};
