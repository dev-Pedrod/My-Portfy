import type { ChangeEvent } from 'react';

import * as Styled from './styles';

type EditorFooterProps = {
  isLoading: boolean;
  loadingText: string;
  isUpdate: boolean;
  onImageChange: (event: ChangeEvent<HTMLInputElement>) => void;
};

/** Rodapé do modal: anexar foto e publicar/salvar (ou carregando). */
export const EditorFooter = ({
  isLoading,
  loadingText,
  isUpdate,
  onImageChange,
}: EditorFooterProps) => (
  <Styled.Footer>
    {!isUpdate && (
      <Styled.AddImageBtn type="button">
        <Styled.AddImage aria-hidden="true" />
        Foto
        <Styled.AddImageInput
          type="file"
          multiple
          accept="image/jpeg, image/png, image/webp, image/gif"
          title="Clique para adicionar"
          aria-label="Adicionar imagem"
          onChange={onImageChange}
          onClick={(event) => {
            event.currentTarget.value = '';
          }}
        />
      </Styled.AddImageBtn>
    )}

    {isLoading ? (
      <Styled.LoadingDiv aria-live="polite">
        <Styled.Loading />
        <Styled.LoadingText>{loadingText}</Styled.LoadingText>
      </Styled.LoadingDiv>
    ) : (
      <Styled.InputButton type="submit">
        {isUpdate ? 'Salvar' : 'Publicar'}
      </Styled.InputButton>
    )}
  </Styled.Footer>
);
