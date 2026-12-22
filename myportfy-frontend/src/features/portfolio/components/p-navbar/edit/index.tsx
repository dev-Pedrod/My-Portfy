import {
  useState,
  type ChangeEvent,
  type Dispatch,
  type FormEvent,
  type SetStateAction,
} from 'react';

import { useSaveNavbar } from '../../../hooks/usePortfolio';
import {
  CloseIcon,
  HeaderBtn,
  Loading,
  LoadingDiv,
  LoadingText,
} from '../../../../../shared/ui/styles/modal-styles';
import { TextComponent } from '../../../../../shared/ui/TextComponent';
import { useToast } from '../../../../../shared/ui/toast';
import type { Navbar } from '../../../types';
import { LinksSection, LogoSection, NavbarSection } from './sections/index';
import * as Styled from './styles';

type NavbarEditProps = {
  props: Navbar;
  toggleConfigs: () => void;
  setProps: Dispatch<SetStateAction<Navbar>>;
  imageHandler: (event: ChangeEvent<HTMLInputElement>) => void;
};

export const NavbarEdit = ({
  props,
  toggleConfigs,
  setProps,
  imageHandler,
}: NavbarEditProps) => {
  const { showToast } = useToast();
  const saveNavbar = useSaveNavbar();
  const [isLoading, setLoading] = useState(false);
  const [loadingText] = useState('processando');

  function onChange(event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
    const regex = /['"*/]/gi;
    const { name } = event.target;
    const value = event.target.value.replace(regex, '');
    setProps((current) => ({ ...current, [name]: value }));
  }

  function onColorChange(name: keyof Navbar) {
    return (event: ChangeEvent<HTMLInputElement>) => {
      setProps((current) => ({ ...current, [name]: event.target.value }));
    };
  }

  const handleSubmit = async (event: FormEvent | React.MouseEvent) => {
    event.preventDefault();
    window.scrollTo(0, 0);
    setLoading(true);
    try {
      const response = await saveNavbar.mutateAsync(props);
      if (response.status === 200) {
        showToast('Navbar salvo com sucesso!', true);
      }
    } catch {
      showToast('Ops! Houve um problema ao salvar a navbar.', false);
    } finally {
      setLoading(false);
      toggleConfigs();
    }
  };

  return (
    <>
      <Styled.OptionsDiv>
        <Styled.Header>
          <TextComponent>Editar componente</TextComponent>
          <HeaderBtn onClick={() => toggleConfigs()}>
            <CloseIcon />
          </HeaderBtn>
        </Styled.Header>
        <Styled.PropsContainer>
          <LogoSection
            props={props}
            setProps={setProps}
            imageHandler={imageHandler}
            onChange={onChange}
            onColorChange={onColorChange}
          />
          <LinksSection
            props={props}
            setProps={setProps}
            onChange={onChange}
            onColorChange={onColorChange}
          />
          <NavbarSection
            props={props}
            setProps={setProps}
            onChange={onChange}
            onColorChange={onColorChange}
          />
        </Styled.PropsContainer>

        <Styled.Footer>
          {isLoading ? (
            <LoadingDiv>
              <Loading />
              <LoadingText>{loadingText}</LoadingText>
            </LoadingDiv>
          ) : (
            <Styled.InputButton onClick={handleSubmit}>
              Salvar
            </Styled.InputButton>
          )}
        </Styled.Footer>
      </Styled.OptionsDiv>
      <Styled.Overlay onClick={() => toggleConfigs()} />
    </>
  );
};
