import { Link } from 'react-router-dom';
import styled from 'styled-components';

const TagLink = styled(Link)`
  color: ${({ theme }) => theme.colors.mintDark};
  font-weight: 700;
  text-decoration: none;
  &:hover {
    text-decoration: underline;
  }
`;

const normalize = (value: string) =>
  value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/**
 * #Categoria conhecida vira link de filtro do feed; @usuario vira
 * link do perfil público. Hashtag desconhecida continua texto puro.
 */
export function linkifyHtml(html: string, categories: string[] = []): string {
  const known = new Map(categories.map((name) => [normalize(name), name]));
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];
  while (walker.nextNode()) textNodes.push(walker.currentNode as Text);
  for (const node of textNodes) {
    if (node.parentElement?.closest('a')) continue;
    const text = node.textContent ?? '';
    const pattern =
      /(?<![\p{L}\p{N}_])#([\p{L}][\p{L}\p{N}_-]*)|(?<![\p{L}\p{N}._%+-])@([A-Za-z0-9][A-Za-z0-9._-]{1,30})/gu;
    let match: RegExpExecArray | null;
    let last = 0;
    const fragment = doc.createDocumentFragment();
    let changed = false;
    while ((match = pattern.exec(text)) !== null) {
      const [whole, hashtag, mention] = match;
      let href: string | null = null;
      if (hashtag && known.has(normalize(hashtag))) {
        href = `/feed?category=${encodeURIComponent(known.get(normalize(hashtag))!)}`;
      } else if (mention && !mention.endsWith('.') && !mention.endsWith('-')) {
        href = `/u/${mention}`;
      }
      if (!href) continue;
      fragment.append(text.slice(last, match.index));
      const link = doc.createElement('a');
      link.href = href;
      link.textContent = whole;
      link.className = 'tag-link';
      fragment.append(link);
      last = match.index + whole.length;
      changed = true;
    }
    if (!changed) continue;
    fragment.append(text.slice(last));
    node.replaceWith(fragment);
  }
  return doc.body.innerHTML;
}

export function LinkifiedText({ value }: { value: string }) {
  const parts = value.split(
    /((?<![\p{L}\p{N}._%+-])@[A-Za-z0-9][A-Za-z0-9._-]{1,30})/gu,
  );
  return (
    <>
      {parts.map((part, index) =>
        part.startsWith('@') && !part.endsWith('.') && !part.endsWith('-') ? (
          <TagLink key={index} to={`/u/${part.slice(1)}`}>
            {part}
          </TagLink>
        ) : (
          part
        ),
      )}
    </>
  );
}
