import type { ChangeEvent, Dispatch, SetStateAction } from 'react';

import { TextComponent } from '../../../../../../shared/ui/TextComponent';
import type { Navbar } from '../../../../types';
import * as Styled from '../styles';
import { FONT_OPTIONS, type SectionProps } from './shared';

export const NavbarSection = ({
  props,
  setProps,
  onChange,
  onColorChange,
}: SectionProps) => (
  <>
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
              <Styled.SelectOptions value="center">Center</Styled.SelectOptions>
              <Styled.SelectOptions value="flex-start">
                Start
              </Styled.SelectOptions>
              <Styled.SelectOptions value="flex-end">End</Styled.SelectOptions>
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
  </>
);
