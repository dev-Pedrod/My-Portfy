import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useWindowVirtualizer } from '@tanstack/react-virtual';

import type { Post } from '../../types/post';
import { Post as PostComponent } from '../PostComponent';

/**
 * Lista virtualizada de posts (#627): só a janela visível (mais a
 * margem de overscan) fica montada; o resto é reciclado ao rolar,
 * com altura medida por item (posts têm alturas muito diferentes).
 * A rolagem é a da janela — a página continua rolando como sempre,
 * e voltar do detalhe mantém a posição porque a lista não desmonta.
 * O tracker de impressões (#622) observa os cards montados; a
 * reciclagem desregistra e registra de novo, sem contar duas vezes
 * (dedupe de sessão no tracker e idempotência no servidor).
 */
type VirtualPostListProps = {
  posts: Post[];
  toggleUpdated: () => void;
  /**
   * Post para rolar até montar (#1109: link direto de post sem
   * foto no PC cai no feed, na posição do post). Consumido uma
   * vez, quando o post aparece na lista carregada.
   */
  scrollToPostId?: string | null;
  onScrollToHandled?: () => void;
};

const ESTIMATED_POST_HEIGHT = 560;
const OVERSCAN_POSTS = 3;

export function VirtualPostList({
  posts,
  toggleUpdated,
  scrollToPostId,
  onScrollToHandled,
}: VirtualPostListProps) {
  const listRef = useRef<HTMLDivElement | null>(null);
  // A margem de rolagem é a distância do topo do documento até a
  // lista (navbar, cabeçalho e composer vêm antes). Ela precisa ser
  // MEDIDA depois da montagem: ler o ref durante o render entrega 0
  // na primeira pintura e um valor velho nas seguintes, e a janela
  // calculada erra por essa diferença — no celular, onde o bloco
  // acima é mais alto, o fim da lista ficava inalcançável.
  // A medida usa a posição real no documento (rect + rolagem atual),
  // não offsetTop, que só coincide quando nenhum ancestral é
  // posicionado.
  const [scrollMargin, setScrollMargin] = useState(0);
  const measureScrollMargin = useCallback(() => {
    const list = listRef.current;
    if (!list) return;
    setScrollMargin(list.getBoundingClientRect().top + window.scrollY);
  }, []);
  // Remede a CADA commit de render, não só na montagem (#920): na
  // carga fria, a lista monta com o skeleton de carga acima dela
  // (3 blocos de mídia 1:1 no feed, 2 na aba de posts do perfil) e
  // a margem medida nesse instante fica ~2,5 mil px maior que a
  // real; quando os dados chegam e o skeleton sai, a lista sobe,
  // mas a margem congelada fazia o virtualizador montar a janela
  // atrasada pela sessão inteira — viewport vazia no meio da
  // rolagem. Uma leitura de layout por commit é desprezível e a
  // margem passa a acompanhar qualquer mudança acima da lista.
  useLayoutEffect(() => {
    measureScrollMargin();
  });
  useEffect(() => {
    window.addEventListener('resize', measureScrollMargin);
    return () => window.removeEventListener('resize', measureScrollMargin);
  }, [measureScrollMargin]);
  const virtualizer = useWindowVirtualizer({
    count: posts.length,
    estimateSize: () => ESTIMATED_POST_HEIGHT,
    overscan: OVERSCAN_POSTS,
    scrollMargin,
    getItemKey: (index) => posts[index]?.publicId ?? index,
  });

  // #1109: rola até o post do link direto quando ele aparece na
  // lista carregada; se ainda não carregou, o efeito roda de novo
  // a cada página nova. Consumido uma única vez.
  useEffect(() => {
    if (!scrollToPostId) return;
    const index = posts.findIndex((post) => post.publicId === scrollToPostId);
    if (index < 0) return;
    virtualizer.scrollToIndex(index, { align: 'start' });
    onScrollToHandled?.();
  }, [scrollToPostId, posts, virtualizer, onScrollToHandled]);

  return (
    <div ref={listRef}>
      <div
        style={{
          height: `${virtualizer.getTotalSize()}px`,
          position: 'relative',
          width: '100%',
        }}
      >
        {virtualizer.getVirtualItems().map((item) => {
          const post = posts[item.index];
          if (!post) return null;
          return (
            <div
              key={item.key}
              data-index={item.index}
              ref={virtualizer.measureElement}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                transform: `translateY(${item.start - scrollMargin}px)`,
              }}
            >
              <PostComponent
                props={post}
                toggleUpdated={toggleUpdated}
                topComment={post.topComment ?? null}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
