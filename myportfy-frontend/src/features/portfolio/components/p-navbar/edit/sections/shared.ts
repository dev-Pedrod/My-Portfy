import type { ChangeEvent, Dispatch, SetStateAction } from 'react';

import type { Navbar } from '../../../../types';

/**
 * Fontes oferecidas no editor. Antes era usado o font-picker-react
 * (incompatível com React 19 e dependente de uma chave de API da
 * Google Fonts embutida no código); um select nativo mantém a
 * funcionalidade sem dependência externa.
 */
export const FONT_OPTIONS = [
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

export type SectionProps = {
  props: Navbar;
  setProps: Dispatch<SetStateAction<Navbar>>;
  onChange: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => void;
  onColorChange: (
    name: keyof Navbar,
  ) => (event: ChangeEvent<HTMLInputElement>) => void;
};
