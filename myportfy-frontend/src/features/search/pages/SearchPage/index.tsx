import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';

import { Navbar } from '../../../../routes/layout/Navbar';
import { Sidebar } from '../../../../routes/layout/Sidebar';
import { PostSkeleton, UserRowSkeleton } from '../../../../shared/ui/Skeleton';
import { resolveAvatarUrl } from '../../../../shared/lib/avatar';
import { ProfileLink } from '../../../../shared/ui/ProfileLink';
import { useSearch } from '../../hooks/useSearch';
import type { SearchType } from '../../types/search';
import { richTextPlainText } from '../../../../shared/rich-text/rich-text';
import { AuthorMenu, FollowButton } from '../../../social';
import * as Styled from './styles';

const TABS: Array<{ id: SearchType; label: string }> = [
  { id: 'all', label: 'Tudo' },
  { id: 'users', label: 'Usuários' },
  { id: 'posts', label: 'Postagens' },
  { id: 'portfolios', label: 'Portfólios' },
];

function parseType(value: string | null): SearchType {
  return TABS.some((tab) => tab.id === value) ? (value as SearchType) : 'all';
}

/**
 * Tela de busca global: o termo, o tipo e a página vivem na URL
 * (/busca?q=&type=&page=), então o resultado é compartilhável e o
 * histórico do navegador funciona. A busca é feita no servidor.
 */
export const SearchPage = () => {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const q = params.get('q') ?? '';
  const type = parseType(params.get('type'));
  const page = Math.max(Number(params.get('page') ?? 0) || 0, 0);
  const [draft, setDraft] = useState(q);
  const [dropdown, setDropdown] = useState(false);
  const [sidebar, setSidebar] = useState(false);

  useEffect(() => setDraft(q), [q]);
  useEffect(() => {
    document.title = q ? `Busca: ${q} | MyPortfy` : 'Busca | MyPortfy';
  }, [q]);

  const { data, isPending, isError, isFetching } = useSearch(q, type, page);

  const update = (
    next: Partial<{ q: string; type: SearchType; page: number }>,
  ) => {
    const merged = { q, type, page, ...next };
    const search = new URLSearchParams();
    if (merged.q) search.set('q', merged.q);
    if (merged.type !== 'all') search.set('type', merged.type);
    if (merged.page > 0) search.set('page', String(merged.page));
    setParams(search);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    update({ q: draft.trim(), page: 0 });
  };

  const hasNext = Boolean(
    data?.users.hasNext || data?.posts.hasNext || data?.portfolios.hasNext,
  );
  const totalResults =
    (data?.users.content.length ?? 0) +
    (data?.posts.content.length ?? 0) +
    (data?.portfolios.content.length ?? 0);
  const showUsers = type === 'all' || type === 'users';
  const showPosts = type === 'all' || type === 'posts';
  const showPortfolios = type === 'all' || type === 'portfolios';

  return (
    <>
      <Navbar
        toggle={() => setDropdown((value) => !value)}
        isOpen={dropdown}
        showSidebar={() => setSidebar((value) => !value)}
      />
      <Sidebar isOpen={sidebar} toggle={() => setSidebar((value) => !value)} />
      <Styled.Main>
        <Styled.Title>Busca</Styled.Title>
        <Styled.Subtitle>
          Encontre usuários, postagens e portfólios da comunidade.
        </Styled.Subtitle>

        <Styled.Form onSubmit={submit} role="search">
          <input
            type="search"
            aria-label="Buscar usuários, postagens e portfólios"
            placeholder="Buscar usuários, postagens e portfólios..."
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
          <button type="submit">Buscar</button>
        </Styled.Form>

        <Styled.Tabs role="tablist" aria-label="Tipo de resultado">
          {TABS.map((tab) => (
            <Styled.Tab
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={type === tab.id}
              $active={type === tab.id}
              onClick={() => update({ type: tab.id, page: 0 })}
            >
              {tab.label}
            </Styled.Tab>
          ))}
        </Styled.Tabs>

        {q.trim().length < 2 ? (
          <Styled.Message>
            Digite pelo menos 2 letras para buscar.
          </Styled.Message>
        ) : isPending ? (
          <>
            {showUsers && <UserRowSkeleton count={3} />}
            {showPosts && <PostSkeleton count={2} />}
            {!showUsers && !showPosts && <UserRowSkeleton count={3} />}
          </>
        ) : isError ? (
          <Styled.Message>
            Não foi possível buscar agora. Tente novamente.
          </Styled.Message>
        ) : totalResults === 0 ? (
          <Styled.Message>
            Nenhum resultado para “{q}”. Tente outro termo.
          </Styled.Message>
        ) : (
          <>
            {showUsers && (data?.users.content.length ?? 0) > 0 && (
              <Styled.Section aria-label="Usuários">
                <h2>Usuários</h2>
                {data?.users.content.map((user) => (
                  <Styled.Card key={user.publicId}>
                    <ProfileLink
                      username={user.username}
                      ariaLabel={`Ver perfil de ${user.fullName || user.username}`}
                    >
                      <img src={resolveAvatarUrl(user)} alt="" />
                    </ProfileLink>
                    <div>
                      <h3>
                        <Link to={`/u/${user.username}`}>
                          {user.fullName || user.username}
                        </Link>
                      </h3>
                      <p>
                        <ProfileLink username={user.username}>
                          @{user.username}
                        </ProfileLink>
                      </p>
                      {user.headline && (
                        <Styled.Meta>{user.headline}</Styled.Meta>
                      )}
                    </div>
                    <FollowButton
                      username={user.username}
                      userPublicId={user.publicId}
                      followedByMe={user.followedByMe}
                      displayName={user.fullName ?? undefined}
                      compact
                    />
                    <AuthorMenu
                      username={user.username}
                      displayName={user.fullName}
                      mutedByMe={user.mutedByMe}
                      blockedByMe={user.blockedByMe}
                    />
                  </Styled.Card>
                ))}
              </Styled.Section>
            )}

            {showPortfolios && (data?.portfolios.content.length ?? 0) > 0 && (
              <Styled.Section aria-label="Portfólios">
                <h2>Portfólios</h2>
                {data?.portfolios.content.map((portfolio) => (
                  <Styled.Card key={portfolio.publicId}>
                    <ProfileLink
                      username={portfolio.username}
                      ariaLabel={`Ver perfil de ${portfolio.displayName || portfolio.username}`}
                    >
                      <img
                        src={resolveAvatarUrl({
                          profilePictureURL: portfolio.photoUrl,
                        })}
                        alt=""
                      />
                    </ProfileLink>
                    <div>
                      <h3>
                        <Link to={`/${portfolio.username}`}>
                          {portfolio.displayName || portfolio.username}
                        </Link>
                      </h3>
                      <p>
                        <ProfileLink username={portfolio.username}>
                          @{portfolio.username}
                        </ProfileLink>
                      </p>
                      {portfolio.headline && (
                        <Styled.Meta>{portfolio.headline}</Styled.Meta>
                      )}
                      {portfolio.bio && (
                        <p>{richTextPlainText(portfolio.bio)}</p>
                      )}
                    </div>
                  </Styled.Card>
                ))}
              </Styled.Section>
            )}

            {showPosts && (data?.posts.content.length ?? 0) > 0 && (
              <Styled.Section aria-label="Postagens">
                <h2>Postagens</h2>
                {data?.posts.content.map((post) => {
                  const excerpt = richTextPlainText(post.content);
                  // Post sem título: o link precisa de texto visível,
                  // senão o card não tem como ser aberto.
                  const heading =
                    post.title?.trim() || excerpt || 'Publicação sem título';
                  return (
                    <Styled.PostCard key={post.publicId}>
                      <ProfileLink
                        username={post.authorUsername}
                        ariaLabel={`Ver perfil de ${post.authorFullName || post.authorUsername}`}
                      >
                        <img
                          src={resolveAvatarUrl({
                            profilePictureURL: post.authorProfilePictureURL,
                          })}
                          alt=""
                        />
                      </ProfileLink>
                      <div>
                        <h3>
                          <Link
                            to={`/post/${post.publicId}`}
                            state={{ background: location }}
                            aria-label={`Abrir publicação ${heading}`}
                          >
                            {heading}
                          </Link>
                        </h3>
                        <p>
                          por{' '}
                          <Styled.AuthorLink to={`/u/${post.authorUsername}`}>
                            {post.authorFullName || post.authorUsername}
                          </Styled.AuthorLink>
                        </p>
                        {excerpt && excerpt !== heading && <p>{excerpt}</p>}
                        <Styled.Meta>
                          {post.categories.join(' · ')}
                          {post.categories.length > 0 ? ' · ' : ''}
                          {post.reactionCount} reações · {post.commentCount}{' '}
                          comentários
                        </Styled.Meta>
                      </div>
                    </Styled.PostCard>
                  );
                })}
              </Styled.Section>
            )}

            {(page > 0 || hasNext) && (
              <Styled.Pagination>
                <button
                  type="button"
                  disabled={page === 0 || isFetching}
                  onClick={() => update({ page: page - 1 })}
                >
                  Anterior
                </button>
                <span>Página {page + 1}</span>
                <button
                  type="button"
                  disabled={!hasNext || isFetching}
                  onClick={() => update({ page: page + 1 })}
                >
                  Próxima
                </button>
              </Styled.Pagination>
            )}
          </>
        )}
      </Styled.Main>
    </>
  );
};
