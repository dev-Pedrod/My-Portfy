import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';

import { Navbar } from '../../../../routes/layout/Navbar';
import { Sidebar } from '../../../../routes/layout/Sidebar';
import { PostSkeleton, UserRowSkeleton } from '../../../../shared/ui/Skeleton';
import { useAvatarResolver } from '../../../../shared/ui/useAvatarResolver';
import { ProfileLink } from '../../../../shared/ui/ProfileLink';
import { useSearchSection } from '../../hooks/useSearch';
import {
  MIN_SEARCH_TERM_LENGTH,
  type PortfolioResult,
  type PostResult,
  type SearchSectionType,
  type SearchType,
  type UserResult,
} from '../../types/search';
import { richTextPlainText } from '../../../../shared/rich-text/rich-text';
import { AuthorMenu, FollowButton } from '../../../social';
import * as Styled from './styles';

const TABS: Array<{ id: SearchType; label: string }> = [
  { id: 'all', label: 'Tudo' },
  { id: 'users', label: 'Usuários' },
  { id: 'posts', label: 'Postagens' },
  { id: 'portfolios', label: 'Portfólios' },
];

// Ordem fixa das seções na aba Tudo: a posição de cada uma não muda
// quando uma seção lenta termina depois das outras (#837).
const SECTION_ORDER: SearchSectionType[] = ['users', 'portfolios', 'posts'];

type SectionStatus = 'loading' | 'error' | 'empty' | 'filled';

type ReportStatus = (section: SearchSectionType, status: SectionStatus) => void;

function parseType(value: string | null): SearchType {
  return TABS.some((tab) => tab.id === value) ? (value as SearchType) : 'all';
}

/**
 * Casca de uma seção da busca (#837): skeleton próprio enquanto
 * carrega, erro com tentar-de-novo só dela quando falha e "ver
 * mais" que pagina só a sua chamada. Seção vazia não ocupa espaço;
 * quem decide a mensagem de "nenhum resultado" é a página, a partir
 * do estado reportado por todas as seções visíveis.
 */
function SectionShell({
  label,
  status,
  skeleton,
  onRetry,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
  children,
}: {
  label: string;
  status: SectionStatus;
  skeleton: ReactNode;
  onRetry: () => void;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onLoadMore: () => void;
  children: ReactNode;
}) {
  if (status === 'empty') return null;

  return (
    <Styled.Section aria-label={label}>
      <h2>{label}</h2>
      {status === 'loading' && skeleton}
      {status === 'error' && (
        <>
          <Styled.Message>
            Não foi possível carregar esta seção agora.
          </Styled.Message>
          <Styled.Pagination>
            <button type="button" onClick={onRetry}>
              Tentar novamente
            </button>
          </Styled.Pagination>
        </>
      )}
      {status === 'filled' && (
        <>
          {children}
          {hasNextPage && (
            <Styled.Pagination>
              <button
                type="button"
                disabled={isFetchingNextPage}
                onClick={onLoadMore}
              >
                {isFetchingNextPage ? 'Carregando...' : 'Ver mais'}
              </button>
            </Styled.Pagination>
          )}
        </>
      )}
    </Styled.Section>
  );
}

function UsersSection({ q, onStatus }: { q: string; onStatus: ReportStatus }) {
  const query = useSearchSection(q, 'users');
  const items = query.data?.pages.flatMap((page) => page.content) ?? [];
  const status: SectionStatus = query.isPending
    ? 'loading'
    : query.isError && !query.data
      ? 'error'
      : items.length === 0
        ? 'empty'
        : 'filled';

  useEffect(() => {
    onStatus('users', status);
  }, [onStatus, status]);

  return (
    <SectionShell
      label="Usuários"
      status={status}
      skeleton={<UserRowSkeleton count={3} />}
      onRetry={() => void query.refetch()}
      hasNextPage={query.hasNextPage}
      isFetchingNextPage={query.isFetchingNextPage}
      onLoadMore={() => void query.fetchNextPage()}
    >
      {items.map((user) => (
        <UserCard key={user.publicId} user={user} />
      ))}
    </SectionShell>
  );
}

function PortfoliosSection({
  q,
  onStatus,
}: {
  q: string;
  onStatus: ReportStatus;
}) {
  const query = useSearchSection(q, 'portfolios');
  const items = query.data?.pages.flatMap((page) => page.content) ?? [];
  const status: SectionStatus = query.isPending
    ? 'loading'
    : query.isError && !query.data
      ? 'error'
      : items.length === 0
        ? 'empty'
        : 'filled';

  useEffect(() => {
    onStatus('portfolios', status);
  }, [onStatus, status]);

  return (
    <SectionShell
      label="Portfólios"
      status={status}
      skeleton={<UserRowSkeleton count={3} />}
      onRetry={() => void query.refetch()}
      hasNextPage={query.hasNextPage}
      isFetchingNextPage={query.isFetchingNextPage}
      onLoadMore={() => void query.fetchNextPage()}
    >
      {items.map((portfolio) => (
        <PortfolioCard key={portfolio.publicId} portfolio={portfolio} />
      ))}
    </SectionShell>
  );
}

function PostsSection({
  q,
  location,
  onStatus,
}: {
  q: string;
  location: ReturnType<typeof useLocation>;
  onStatus: ReportStatus;
}) {
  const query = useSearchSection(q, 'posts');
  const items = query.data?.pages.flatMap((page) => page.content) ?? [];
  const status: SectionStatus = query.isPending
    ? 'loading'
    : query.isError && !query.data
      ? 'error'
      : items.length === 0
        ? 'empty'
        : 'filled';

  useEffect(() => {
    onStatus('posts', status);
  }, [onStatus, status]);

  return (
    <SectionShell
      label="Postagens"
      status={status}
      skeleton={<PostSkeleton count={2} />}
      onRetry={() => void query.refetch()}
      hasNextPage={query.hasNextPage}
      isFetchingNextPage={query.isFetchingNextPage}
      onLoadMore={() => void query.fetchNextPage()}
    >
      {items.map((post) => (
        <PostCard key={post.publicId} post={post} location={location} />
      ))}
    </SectionShell>
  );
}

function UserCard({ user }: { user: UserResult }) {
  const avatarUrl = useAvatarResolver();
  return (
    <Styled.Card>
      <ProfileLink
        username={user.username}
        ariaLabel={`Ver perfil de ${user.fullName || user.username}`}
      >
        <img src={avatarUrl(user)} alt="" />
      </ProfileLink>
      <div>
        <h3>
          <Link to={`/u/${user.username}`}>
            {user.fullName || user.username}
          </Link>
        </h3>
        <p>
          <ProfileLink username={user.username}>@{user.username}</ProfileLink>
        </p>
        {user.headline && <Styled.Meta>{user.headline}</Styled.Meta>}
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
  );
}

function PortfolioCard({ portfolio }: { portfolio: PortfolioResult }) {
  const avatarUrl = useAvatarResolver();
  return (
    <Styled.Card>
      <ProfileLink
        username={portfolio.username}
        ariaLabel={`Ver perfil de ${portfolio.displayName || portfolio.username}`}
      >
        <img
          src={avatarUrl({
            profilePictureURL: portfolio.photoUrl,
          })}
          alt=""
        />
      </ProfileLink>
      <div>
        <h3>
          <Link to={`/p/${portfolio.username}`}>
            {portfolio.displayName || portfolio.username}
          </Link>
        </h3>
        <p>
          <ProfileLink username={portfolio.username}>
            @{portfolio.username}
          </ProfileLink>
        </p>
        {portfolio.headline && <Styled.Meta>{portfolio.headline}</Styled.Meta>}
        {portfolio.bio && <p>{richTextPlainText(portfolio.bio)}</p>}
      </div>
    </Styled.Card>
  );
}

function PostCard({
  post,
  location,
}: {
  post: PostResult;
  location: ReturnType<typeof useLocation>;
}) {
  const avatarUrl = useAvatarResolver();
  const excerpt = richTextPlainText(post.content);
  // Post sem título: o link precisa de texto visível,
  // senão o card não tem como ser aberto.
  const heading = post.title?.trim() || excerpt || 'Publicação sem título';
  return (
    <Styled.PostCard>
      <ProfileLink
        username={post.authorUsername}
        ariaLabel={`Ver perfil de ${post.authorFullName || post.authorUsername}`}
      >
        <img
          src={avatarUrl({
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
          {post.reactionCount} reações · {post.commentCount} comentários
        </Styled.Meta>
      </div>
    </Styled.PostCard>
  );
}

/**
 * Seções visíveis da busca, cada uma com a sua chamada em paralelo
 * (#837). A mensagem de "nenhum resultado" só aparece quando todas
 * as seções visíveis terminaram vazias — erro de uma seção é dela e
 * não vira vazio das outras.
 */
function SearchResults({
  q,
  type,
  location,
}: {
  q: string;
  type: SearchType;
  location: ReturnType<typeof useLocation>;
}) {
  const [statuses, setStatuses] = useState<
    Partial<Record<SearchSectionType, SectionStatus>>
  >({});
  const reportStatus: ReportStatus = useCallback((section, status) => {
    setStatuses((current) =>
      current[section] === status ? current : { ...current, [section]: status },
    );
  }, []);

  const visible: SearchSectionType[] = type === 'all' ? SECTION_ORDER : [type];
  const allEmpty = visible.every((section) => statuses[section] === 'empty');

  if (allEmpty) {
    return (
      <Styled.Message>
        Nenhum resultado para “{q}”. Tente outro termo.
      </Styled.Message>
    );
  }

  return (
    <>
      {visible.includes('users') && (
        <UsersSection q={q} onStatus={reportStatus} />
      )}
      {visible.includes('portfolios') && (
        <PortfoliosSection q={q} onStatus={reportStatus} />
      )}
      {visible.includes('posts') && (
        <PostsSection q={q} location={location} onStatus={reportStatus} />
      )}
    </>
  );
}

/**
 * Tela de busca global: o termo e o tipo vivem na URL
 * (/busca?q=&type=), então o resultado é compartilhável e o
 * histórico do navegador funciona. A busca é feita no servidor,
 * uma chamada por tipo em paralelo (#837).
 */
export const SearchPage = () => {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const q = params.get('q') ?? '';
  const type = parseType(params.get('type'));
  const [draft, setDraft] = useState(q);
  const [dropdown, setDropdown] = useState(false);
  const [sidebar, setSidebar] = useState(false);

  useEffect(() => setDraft(q), [q]);
  useEffect(() => {
    document.title = q ? `Busca: ${q} | MyPortfy` : 'Busca | MyPortfy';
  }, [q]);

  const update = (next: Partial<{ q: string; type: SearchType }>) => {
    const merged = { q, type, ...next };
    const search = new URLSearchParams();
    if (merged.q) search.set('q', merged.q);
    if (merged.type !== 'all') search.set('type', merged.type);
    setParams(search);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    update({ q: draft.trim() });
  };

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
              onClick={() => update({ type: tab.id })}
            >
              {tab.label}
            </Styled.Tab>
          ))}
        </Styled.Tabs>

        {q.trim().length < MIN_SEARCH_TERM_LENGTH ? (
          <Styled.Message>
            Digite pelo menos {MIN_SEARCH_TERM_LENGTH} letras para buscar.
          </Styled.Message>
        ) : (
          <SearchResults
            key={`${q}|${type}`}
            q={q}
            type={type}
            location={location}
          />
        )}
      </Styled.Main>
    </>
  );
};
