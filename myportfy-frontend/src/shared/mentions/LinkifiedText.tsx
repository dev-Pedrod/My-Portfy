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

/** Categoria que o linkify conhece: id para o filtro, nome para casar. */
export type LinkifyCategory = { id: number; name: string };

/**
 * Destino do clique numa hashtag (#1196): hashtag que casa com
 * uma categoria (sem diferenciar caixa nem acentos) abre a busca
 * já filtrada por ela; as demais abrem a busca pelo termo da
 * hashtag. O filtro do feed não existe mais: quem filtra é a
 * tela de pesquisa.
 */
export function hashtagSearchHref(
  hashtag: string,
  categories: LinkifyCategory[],
): string {
  const match = categories.find(
    (category) => normalize(category.name) === normalize(hashtag),
  );
  return match
    ? `/busca?type=posts&categoryId=${match.id}`
    : `/busca?q=${encodeURIComponent(hashtag)}`;
}

/**
 * #Hashtag vira link para a busca (filtrada pela categoria que
 * casa, ou pelo termo); @usuario vira link do perfil público.
 * Sem a lista de categorias de quem renderiza, hashtag continua
 * texto puro: o linkify de hashtag é comportamento das postagens.
 */
export function linkifyHtml(
  html: string,
  categories?: LinkifyCategory[],
): string {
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
      if (hashtag && categories !== undefined) {
        href = hashtagSearchHref(hashtag, categories);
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
