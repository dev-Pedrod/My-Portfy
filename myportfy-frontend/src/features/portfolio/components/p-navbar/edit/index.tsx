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
import * as Styled from './styles';

/**
 * Fontes oferecidas no editor. Antes era usado o font-picker-react
 * (incompatível com React 19 e dependente de uma chave de API da
 * Google Fonts embutida no código); um select nativo mantém a
 * funcionalidade sem dependência externa.
 */
const FONT_OPTIONS = [
  'Montserrat',
  'Open Sans',
  'Roboto',
  'Poppins',
  'Lato',
  'Inter',
  'Playfair Display',
  'Merriweather',
  'Source Code Pro',
  'Ubuntu',
];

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
          {/* EDIT LOGO */}

          <Styled.Header $secondHeader>
            <TextComponent>Editar Logo</TextComponent>
          </Styled.Header>
          <Styled.PropsWrap>
            <Styled.Options>
              <Styled.DivProps>
                <Styled.Labels>Cor:</Styled.Labels>
                <Styled.ColorDiv>
                  <Styled.Color $color={props.logoColor} />
                </Styled.ColorDiv>
                <Styled.Inputs
                  placeholder="Cor da logo"
                  name="logoColor"
                  type="color"
                  value={props.logoColor}
                  maxLength={16}
                  onChange={onChange}
                />
              </Styled.DivProps>

              <Styled.DivProps>
                <Styled.Labels>Tamanho:</Styled.Labels>
                <Styled.Inputs
                  name="logoSize"
                  type="range"
                  value={props.logoSize}
                  max={45}
                  min={1}
                  onChange={onChange}
                />
              </Styled.DivProps>
              <Styled.DivProps>
                <Styled.Labels>Logo:</Styled.Labels>
                <Styled.Inputs
                  placeholder="Logo"
                  name="logoText"
                  type="text"
                  value={props.logoText}
                  maxLength={16}
                  onChange={onChange}
                />
              </Styled.DivProps>
              <Styled.DivProps>
                <Styled.Labels>Imagem:</Styled.Labels>

                <Styled.AddImageInput
                  type="file"
                  accept="image/*"
                  title="Clique para adicionar"
                  onChange={imageHandler}
                  onClick={(event) => {
                    event.currentTarget.value = '';
                  }}
                />
                {props.logoImg && (
                  <Styled.DivIcon
                    title="Clique para remover"
                    onClick={() =>
                      setProps((current) => ({ ...current, logoImg: null }))
                    }
                  >
                    <Styled.ImageTrash />
                  </Styled.DivIcon>
                )}
              </Styled.DivProps>
              <Styled.DivProps>
                <Styled.Labels>Fonte:</Styled.Labels>
                <Styled.Select
                  name="logoFont"
                  aria-label="Fonte"
                  value={props.logoFont}
                  onChange={onChange}
                >
                  {FONT_OPTIONS.map((font) => (
                    <Styled.SelectOptions key={font} value={font}>
                      {font}
                    </Styled.SelectOptions>
                  ))}
                </Styled.Select>
              </Styled.DivProps>
              <Styled.DivProps>
                <Styled.Labels>Negrito:</Styled.Labels>
                <Styled.Inputs
                  $widthAuto
                  name="logoBold"
                  type="checkbox"
                  checked={props.logoBold}
                  onChange={() =>
                    setProps((current) => ({
                      ...current,
                      logoBold: !current.logoBold,
                    }))
                  }
                />
              </Styled.DivProps>
              <Styled.DivProps>
                <Styled.Labels>Itálico:</Styled.Labels>
                <Styled.CheckboxDiv>
                  <Styled.Inputs
                    $widthAuto
                    name="logoItalic"
                    type="checkbox"
                    checked={props.logoItalic}
                    onChange={() =>
                      setProps((current) => ({
                        ...current,
                        logoItalic: !current.logoItalic,
                      }))
                    }
                  />
                </Styled.CheckboxDiv>
              </Styled.DivProps>
            </Styled.Options>
            <Styled.ColorPicker>
              <Styled.Inputs
                type="color"
                aria-label="Cor da logo"
                value={
                  /^#[0-9a-fA-F]{6}$/.test(props.logoColor)
                    ? props.logoColor
                    : '#000000'
                }
                onChange={onColorChange('logoColor')}
              />
            </Styled.ColorPicker>
          </Styled.PropsWrap>

          {/* EDIT LINKS */}

          <Styled.Header $secondHeader $borderTop>
            <TextComponent>Editar Links</TextComponent>
          </Styled.Header>
          <Styled.PropsWrap>
            <Styled.Options>
              <Styled.DivProps>
                <Styled.Labels>Cor:</Styled.Labels>
                <Styled.ColorDiv>
                  <Styled.Color $color={props.navTextColor} />
                </Styled.ColorDiv>
                <Styled.Inputs
                  placeholder="Cor dos links"
                  name="navTextColor"
                  type="text"
                  value={props.navTextColor}
                  maxLength={16}
                  onChange={onChange}
                />
              </Styled.DivProps>
              <Styled.DivProps>
                <Styled.Labels>Fonte:</Styled.Labels>
                <Styled.Select
                  name="linkFont"
                  aria-label="Fonte"
                  value={props.linkFont}
                  onChange={onChange}
                >
                  {FONT_OPTIONS.map((font) => (
                    <Styled.SelectOptions key={font} value={font}>
                      {font}
                    </Styled.SelectOptions>
                  ))}
                </Styled.Select>
              </Styled.DivProps>
              <Styled.DivProps>
                <Styled.Labels>Negrito:</Styled.Labels>
                <Styled.Inputs
                  $widthAuto
                  name="linkBold"
                  type="checkbox"
                  checked={props.linkBold}
                  onChange={() =>
                    setProps((current) => ({
                      ...current,
                      linkBold: !current.linkBold,
                    }))
                  }
                />
              </Styled.DivProps>
              <Styled.DivProps>
                <Styled.Labels>Itálico:</Styled.Labels>
                <Styled.CheckboxDiv>
                  <Styled.Inputs
                    $widthAuto
                    name="linkItalic"
                    type="checkbox"
                    checked={props.linkItalic}
                    onChange={() =>
                      setProps((current) => ({
                        ...current,
                        linkItalic: !current.linkItalic,
                      }))
                    }
                  />
                </Styled.CheckboxDiv>
              </Styled.DivProps>

              <Styled.DivProps>
                <Styled.Labels>Tamanho:</Styled.Labels>
                <Styled.Inputs
                  name="linkSize"
                  type="range"
                  value={props.linkSize}
                  max={24}
                  min={10}
                  onChange={onChange}
                />
              </Styled.DivProps>

              <Styled.DivProps>
                <Styled.Labels>Borda:</Styled.Labels>
                <Styled.ColorDiv>
                  <Styled.Color $color={props.linkBorderColor} />
                </Styled.ColorDiv>
                <Styled.Inputs
                  placeholder="Cor da borda"
                  name="linkBorderColor"
                  type="text"
                  value={props.linkBorderColor}
                  maxLength={16}
                  onChange={onChange}
                />
              </Styled.DivProps>
            </Styled.Options>
            <Styled.ColorPicker>
              <Styled.Inputs
                type="color"
                aria-label="Cor dos links"
                value={
                  /^#[0-9a-fA-F]{6}$/.test(props.navTextColor)
                    ? props.navTextColor
                    : '#000000'
                }
                onChange={onColorChange('navTextColor')}
              />
            </Styled.ColorPicker>
          </Styled.PropsWrap>

          {/* EDIT NAVBAR*/}

          <Styled.Header $secondHeader $borderTop>
            <TextComponent>Editar Navbar</TextComponent>
          </Styled.Header>
          <Styled.PropsWrap>
            <Styled.Options>
              <Styled.DivProps>
                <Styled.Labels>Cor:</Styled.Labels>
                <Styled.ColorDiv>
                  <Styled.Color $color={props.background} />
                </Styled.ColorDiv>
                <Styled.Inputs
                  placeholder="Cor de fundo"
                  name="background"
                  type="text"
                  value={props.background}
                  maxLength={16}
                  onChange={onChange}
                />
              </Styled.DivProps>
              <Styled.DivProps>
                <Styled.Labels>Borda:</Styled.Labels>
                <Styled.Inputs
                  $widthAuto
                  name="border"
                  type="checkbox"
                  checked={props.border}
                  onChange={() =>
                    setProps((current) => ({
                      ...current,
                      border: !current.border,
                    }))
                  }
                />
              </Styled.DivProps>

              <Styled.DivProps>
                <Styled.Labels>Sombra:</Styled.Labels>
                <Styled.CheckboxDiv>
                  <Styled.Inputs
                    $widthAuto
                    name="shadow"
                    type="checkbox"
                    checked={props.shadow}
                    onChange={() =>
                      setProps((current) => ({
                        ...current,
                        shadow: !current.shadow,
                      }))
                    }
                  />
                </Styled.CheckboxDiv>
              </Styled.DivProps>

              <Styled.DivProps>
                <Styled.Labels>Fundo:</Styled.Labels>
                <Styled.CheckboxDiv>
                  <Styled.Inputs
                    $widthAuto
                    name="hasBackground"
                    type="checkbox"
                    checked={props.hasBackground}
                    onChange={() =>
                      setProps((current) => ({
                        ...current,
                        hasBackground: !current.hasBackground,
                      }))
                    }
                  />
                </Styled.CheckboxDiv>
              </Styled.DivProps>

              <Styled.DivProps>
                <Styled.Labels>Espaçamento:</Styled.Labels>
                <Styled.CheckboxDiv>
                  <Styled.Select
                    $widthAuto
                    name="navJustifyContent"
                    onChange={onChange}
                  >
                    <Styled.SelectOptions value="space-between">
                      Beetwen
                    </Styled.SelectOptions>
                    <Styled.SelectOptions value="space-around">
                      Around
                    </Styled.SelectOptions>
                    <Styled.SelectOptions value="space-evenly">
                      Evenly
                    </Styled.SelectOptions>
                    <Styled.SelectOptions value="center">
                      Center
                    </Styled.SelectOptions>
                    <Styled.SelectOptions value="flex-start">
                      Start
                    </Styled.SelectOptions>
                    <Styled.SelectOptions value="flex-end">
                      End
                    </Styled.SelectOptions>
                  </Styled.Select>
                </Styled.CheckboxDiv>
              </Styled.DivProps>
            </Styled.Options>
            <Styled.ColorPicker>
              <Styled.Inputs
                type="color"
                aria-label="Cor de fundo"
                value={
                  /^#[0-9a-fA-F]{6}$/.test(props.background)
                    ? props.background
                    : '#000000'
                }
                onChange={onColorChange('background')}
              />
            </Styled.ColorPicker>
          </Styled.PropsWrap>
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
