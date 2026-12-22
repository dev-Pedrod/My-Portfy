import type { ChangeEvent, Dispatch, SetStateAction } from 'react';

import { TextComponent } from '../../../../../../shared/ui/TextComponent';
import type { Navbar } from '../../../../types';
import * as Styled from '../styles';
import { FONT_OPTIONS, type SectionProps } from './shared';

export const LinksSection = ({
  props,
  setProps,
  onChange,
  onColorChange,
}: SectionProps) => (
  <>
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
  </>
);
