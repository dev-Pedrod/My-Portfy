import {
  FaBold,
  FaItalic,
  FaListOl,
  FaListUl,
  FaUnderline,
} from 'react-icons/fa';
import type { ReactNode } from 'react';

import { Toolbar, ToolButton } from './editor-styles';

type EditorToolbarProps = {
  plain?: boolean;
  allowHeadings: boolean;
  run: (command: string, argument?: string) => void;
};

/** Barra de formatação do editor rico (negrito, listas, títulos). */
export const EditorToolbar = ({
  plain,
  allowHeadings,
  run,
}: EditorToolbarProps) => {
  const tool = (label: string, action: () => void, children: ReactNode) => (
    <ToolButton
      type="button"
      aria-label={label}
      title={label}
      onMouseDown={(event) => event.preventDefault()}
      onClick={action}
    >
      {children}
    </ToolButton>
  );
  return (
    <Toolbar $plain={plain} role="toolbar" aria-label="Formatação">
      {tool('Negrito', () => run('bold'), <FaBold aria-hidden="true" />)}
      {tool('Itálico', () => run('italic'), <FaItalic aria-hidden="true" />)}
      {tool(
        'Sublinhado',
        () => run('underline'),
        <FaUnderline aria-hidden="true" />,
      )}
      {allowHeadings && tool('Título', () => run('formatBlock', 'h3'), 'H')}
      {allowHeadings && tool('Parágrafo', () => run('formatBlock', 'p'), 'P')}
      {tool(
        'Lista com marcadores',
        () => run('insertUnorderedList'),
        <FaListUl aria-hidden="true" />,
      )}
      {tool(
        'Lista numerada',
        () => run('insertOrderedList'),
        <FaListOl aria-hidden="true" />,
      )}
    </Toolbar>
  );
};
