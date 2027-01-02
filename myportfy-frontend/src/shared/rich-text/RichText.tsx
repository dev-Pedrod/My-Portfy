import { memo, useMemo } from 'react';
import styled from 'styled-components';

import { richTextToHtml } from './rich-text';
import { linkifyHtml, type LinkifyCategory } from '../mentions/LinkifiedText';

const Container = styled.div`
  overflow-wrap: anywhere;
  p,
  ul,
  ol,
  blockquote {
    margin: 0 0 0.6em;
  }
  p:last-child,
  ul:last-child,
  ol:last-child,
  blockquote:last-child {
    margin-bottom: 0;
  }
  h3 {
    font-size: 1.15em;
    margin: 0.7em 0 0.35em;
  }
  h4 {
    font-size: 1.02em;
    margin: 0.7em 0 0.35em;
  }
  ul,
  ol {
    padding-left: 1.4em;
  }
  blockquote {
    border-left: 3px solid ${({ theme }) => theme.colors.mintStrong};
    padding-left: 0.8em;
    opacity: 0.9;
  }
  a {
    color: ${({ theme }) => theme.colors.mintDark};
    text-decoration: underline;
  }
  a.tag-link {
    font-weight: 700;
    text-decoration: none;
  }
  a.tag-link:hover {
    text-decoration: underline;
  }
`;

/** Renderiza texto rico salvo (ou texto puro legado) já sanitizado. */
export const RichText = memo(function RichText({
  value,
  className,
  categories,
}: {
  value: string | null | undefined;
  className?: string;
  /**
   * Categorias do post (#1196): com a lista, #hashtag vira link
   * para a busca (filtrada pela categoria que casa, ou pelo
   * termo). Sem a lista, hashtag continua texto puro.
   */
  categories?: LinkifyCategory[];
}) {
  const html = useMemo(
    () => (value ? linkifyHtml(richTextToHtml(value), categories) : ''),
    [value, categories],
  );
  if (!value) return null;
  return (
    <Container
      className={className}
      // HTML passa pela whitelist de sanitizeRichHtml antes de chegar aqui.
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
});
