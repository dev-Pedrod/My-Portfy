import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from 'styled-components';
import { describe, expect, it } from 'vitest';

import { theme } from '../ui/styles/theme';
import { categorySuggestions, triggerBeforeCaret } from './index';
import { LinkifiedText, linkifyHtml } from './LinkifiedText';

describe('hashtags e menções', () => {
  it('detecta gatilho # e @ antes do cursor', () => {
    expect(triggerBeforeCaret('ola #Tec')).toEqual({
      kind: '#',
      query: 'Tec',
      start: 4,
    });
    expect(triggerBeforeCaret('oi @dev-p')).toEqual({
      kind: '@',
      query: 'dev-p',
      start: 3,
    });
    expect(triggerBeforeCaret('email a@b.com')).toBeNull();
  });

  it('sugere categorias existentes filtrando sem acento', () => {
    const found = categorySuggestions(
      [
        { id: 1, name: 'Geral' },
        { id: 2, name: 'Tecnologia' },
      ],
      'tec',
    );
    expect(found.map((item) => item.label)).toEqual(['#Tecnologia']);
  });

  it('hashtag conhecida vira link de filtro e desconhecida fica texto', () => {
    const html = linkifyHtml('<p>#Tecnologia #Inventada @dev-pedrod</p>', [
      'Tecnologia',
    ]);
    expect(html).toContain('href="/feed?category=Tecnologia"');
    expect(html).toContain('href="/u/dev-pedrod"');
    expect(html).not.toContain('category=Inventada');
  });

  it('menção em comentário vira link do perfil', () => {
    render(
      <ThemeProvider theme={theme}>
        <MemoryRouter>
          <LinkifiedText value="oi @dev-pedrod tudo bem" />
        </MemoryRouter>
      </ThemeProvider>,
    );
    expect(screen.getByRole('link', { name: '@dev-pedrod' })).toHaveAttribute(
      'href',
      '/u/dev-pedrod',
    );
  });
});
