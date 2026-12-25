import { useRef } from 'react';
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
};

const ESTIMATED_POST_HEIGHT = 560;
const OVERSCAN_POSTS = 3;

export function VirtualPostList({
  posts,
  toggleUpdated,
}: VirtualPostListProps) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const scrollMargin = listRef.current?.offsetTop ?? 0;
  const virtualizer = useWindowVirtualizer({
    count: posts.length,
    estimateSize: () => ESTIMATED_POST_HEIGHT,
    overscan: OVERSCAN_POSTS,
    scrollMargin,
    getItemKey: (index) => posts[index]?.publicId ?? index,
  });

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
