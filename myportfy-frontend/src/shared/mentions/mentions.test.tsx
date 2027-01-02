import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from 'styled-components';
import { describe, expect, it } from 'vitest';

import { theme } from '../ui/styles/theme';
import { categorySuggestions, triggerBeforeCaret } from './index';
import { hashtagSearchHref, LinkifiedText, linkifyHtml } from './LinkifiedText';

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

  // #1196: o clique na hashtag abre a pesquisa, nunca mais o
  // filtro do feed (que deixou de existir).
  it('hashtag de categoria abre a busca filtrada e as demais, a busca pelo termo', () => {
    const html = linkifyHtml('<p>#Tecnologia #Inventada @dev-pedrod</p>', [
      { id: 7, name: 'Tecnologia' },
    ]);
    // No HTML serializado o & do href aparece escapado (&amp;).
    expect(html).toContain('href="/busca?type=posts&amp;categoryId=7"');
    expect(html).toContain('href="/busca?q=Inventada"');
    expect(html).toContain('href="/u/dev-pedrod"');
    expect(html).not.toContain('/feed?category=');
  });

  it('casamento hashtag e categoria ignora caixa e acentos (#1196)', () => {
    const categories = [{ id: 7, name: 'Tecnologia' }];
    expect(hashtagSearchHref('tecnologia', categories)).toBe(
      '/busca?type=posts&categoryId=7',
    );
    expect(hashtagSearchHref('TECNOLOGIA', categories)).toBe(
      '/busca?type=posts&categoryId=7',
    );
    expect(hashtagSearchHref('Atenção', [{ id: 3, name: 'Atencao' }])).toBe(
      '/busca?type=posts&categoryId=3',
    );
    expect(hashtagSearchHref('Inventada', categories)).toBe(
      '/busca?q=Inventada',
    );
  });

  it('sem a lista de categorias, hashtag continua texto puro', () => {
    const html = linkifyHtml('<p>#Tecnologia @dev-pedrod</p>');
    expect(html).not.toContain('/busca');
    expect(html).toContain('href="/u/dev-pedrod"');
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
