import type { ChangeEvent, Dispatch, SetStateAction } from 'react';

import { TextComponent } from '../../../../../../shared/ui/TextComponent';
import type { Navbar } from '../../../../types';
import * as Styled from '../styles';
import { FONT_OPTIONS, type SectionProps } from './shared';

export const LogoSection = ({
  props,
  setProps,
  imageHandler,
  onChange,
  onColorChange,
}: SectionProps & {
  imageHandler: (event: ChangeEvent<HTMLInputElement>) => void;
}) => (
  <>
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
  </>
);
