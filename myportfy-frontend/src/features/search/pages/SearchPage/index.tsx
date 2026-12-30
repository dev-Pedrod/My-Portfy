import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { Navbar } from '../../../../routes/layout/Navbar';
import { Sidebar } from '../../../../routes/layout/Sidebar';
import { PostSkeleton, UserRowSkeleton } from '../../../../shared/ui/Skeleton';
import { useAvatarResolver } from '../../../../shared/ui/useAvatarResolver';
import { ProfileLink } from '../../../../shared/ui/ProfileLink';
import { useCategories } from '../../../feed/hooks/useFeed';
import { useSearchSection } from '../../hooks/useSearch';
import {
  DEFAULT_SEARCH_FILTERS,
  MIN_SEARCH_TERM_LENGTH,
  type PortfolioResult,
  type SearchFilters,
  type SearchSectionType,
  type SearchSort,
  type SearchType,
  type UserResult,
} from '../../types/search';
import { richTextPlainText } from '../../../../shared/rich-text/rich-text';
import { AuthorMenu, FollowButton } from '../../../social';
import { Post } from '../../../feed/components/PostComponent';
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

const SORT_OPTIONS: Array<{ id: SearchSort; label: string }> = [
  { id: 'relevance', label: 'Relevância' },
  { id: 'newest', label: 'Mais recentes' },
  { id: 'oldest', label: 'Mais antigos' },
];

function parseSort(value: string | null): SearchSort {
  return SORT_OPTIONS.some((option) => option.id === value)
    ? (value as SearchSort)
    : 'relevance';
}

function parseCategoryId(value: string | null): number | null {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

/**
 * Filtros vivem na URL junto do termo e do tipo (#1144): a busca
 * filtrada é compartilhável e o histórico do navegador volta para
 * ela. Parâmetro ausente ou inválido é o padrão (relevância, sem
 * filtro), o mesmo que o servidor assume.
 */
function parseFilters(params: URLSearchParams): SearchFilters {
  return {
    sort: parseSort(params.get('sort')),
    categoryId: parseCategoryId(params.get('categoryId')),
    hasPhoto: params.get('hasPhoto') === 'true',
    onlyWithPortfolio: params.get('onlyWithPortfolio') === 'true',
    onlyNotFollowing: params.get('onlyNotFollowing') === 'true',
  };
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

/**
 * Barra de filtros da busca (#1144): a ordenação vale para todas
 * as seções visíveis e cada seção mostra só os filtros dela —
 * categoria e foto nas postagens, portfólio e não seguidos nos
 * usuários. Portfólios não têm filtro de categoria porque o modelo
 * atual não guarda categoria de portfólio: a tela não oferece o
 * que o servidor não tem. Nada é filtrado localmente; cada chip
 * muda a URL e a busca inteira refaz no servidor.
 */
function FilterBar({
  type,
  filters,
  onChange,
}: {
  type: SearchType;
  filters: SearchFilters;
  onChange: (next: Partial<SearchFilters>) => void;
}) {
  const categories = useCategories();
  const showUsers = type === 'all' || type === 'users';
  const showPosts = type === 'all' || type === 'posts';

  return (
    <Styled.Filters>
      <Styled.FilterRow role="group" aria-label="Ordenar resultados">
        <Styled.FilterLabel>Ordenar</Styled.FilterLabel>
        {SORT_OPTIONS.map((option) => (
          <Styled.FilterChip
            key={option.id}
            type="button"
            aria-pressed={filters.sort === option.id}
            $active={filters.sort === option.id}
            onClick={() => onChange({ sort: option.id })}
          >
            {option.label}
          </Styled.FilterChip>
        ))}
      </Styled.FilterRow>

      {showPosts && categories.data && (
        <Styled.FilterRow role="group" aria-label="Categoria das postagens">
          <Styled.FilterLabel>Categoria</Styled.FilterLabel>
          <Styled.FilterChip
            type="button"
            aria-pressed={filters.categoryId === null}
            $active={filters.categoryId === null}
            onClick={() => onChange({ categoryId: null })}
          >
            Todas
          </Styled.FilterChip>
          {categories.data.map((category) => (
            <Styled.FilterChip
              key={category.id}
              type="button"
              aria-pressed={filters.categoryId === category.id}
              $active={filters.categoryId === category.id}
              onClick={() => onChange({ categoryId: category.id })}
            >
              {category.name}
            </Styled.FilterChip>
          ))}
        </Styled.FilterRow>
      )}

      {showPosts && (
        <Styled.FilterRow>
          <Styled.FilterChip
            type="button"
            aria-pressed={filters.hasPhoto}
            $active={filters.hasPhoto}
            onClick={() => onChange({ hasPhoto: !filters.hasPhoto })}
          >
            Somente com foto
          </Styled.FilterChip>
        </Styled.FilterRow>
      )}

      {showUsers && (
        <Styled.FilterRow>
          <Styled.FilterChip
            type="button"
            aria-pressed={filters.onlyWithPortfolio}
            $active={filters.onlyWithPortfolio}
            onClick={() =>
              onChange({ onlyWithPortfolio: !filters.onlyWithPortfolio })
            }
          >
            Somente com portfólio
          </Styled.FilterChip>
          <Styled.FilterChip
            type="button"
            aria-pressed={filters.onlyNotFollowing}
            $active={filters.onlyNotFollowing}
            onClick={() =>
              onChange({ onlyNotFollowing: !filters.onlyNotFollowing })
            }
          >
            Somente quem não sigo
          </Styled.FilterChip>
        </Styled.FilterRow>
      )}
    </Styled.Filters>
  );
}

function UsersSection({
  q,
  filters,
  onStatus,
}: {
  q: string;
  filters: SearchFilters;
  onStatus: ReportStatus;
}) {
  const query = useSearchSection(q, 'users', filters);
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
  filters,
  onStatus,
}: {
  q: string;
  filters: SearchFilters;
  onStatus: ReportStatus;
}) {
  const query = useSearchSection(q, 'portfolios', filters);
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

/**
 * Postagens da busca com o MESMO componente do feed (#1141):
 * foto, reações, comentários, favorito e abertura do detalhe
 * se comportam como no feed, sem cartão simplificado paralelo.
 * Editar/excluir um post pela seção recarrega a própria seção.
 */
function PostsSection({
  q,
  filters,
  onStatus,
}: {
  q: string;
  filters: SearchFilters;
  onStatus: ReportStatus;
}) {
  const query = useSearchSection(q, 'posts', filters);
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
        <Post
          key={post.publicId}
          props={post}
          toggleUpdated={() => void query.refetch()}
        />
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

/**
 * Seções visíveis da busca, cada uma com a sua chamada em paralelo
 * (#837). A mensagem de "nenhum resultado" só aparece quando todas
 * as seções visíveis terminaram vazias — erro de uma seção é dela e
 * não vira vazio das outras.
 */
function SearchResults({
  q,
  type,
  filters,
}: {
  q: string;
  type: SearchType;
  filters: SearchFilters;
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
        <UsersSection q={q} filters={filters} onStatus={reportStatus} />
      )}
      {visible.includes('portfolios') && (
        <PortfoliosSection q={q} filters={filters} onStatus={reportStatus} />
      )}
      {visible.includes('posts') && (
        <PostsSection q={q} filters={filters} onStatus={reportStatus} />
      )}
    </>
  );
}

/**
 * Tela de busca global: o termo, o tipo e os filtros vivem na URL
 * (/busca?q=&type=&sort=...), então o resultado é compartilhável e
 * o histórico do navegador funciona. A busca é feita no servidor,
 * uma chamada por tipo em paralelo (#837).
 */
export const SearchPage = () => {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const type = parseType(params.get('type'));
  const filters = parseFilters(params);
  const [draft, setDraft] = useState(q);
  const [dropdown, setDropdown] = useState(false);
  const [sidebar, setSidebar] = useState(false);

  useEffect(() => setDraft(q), [q]);
  useEffect(() => {
    document.title = q ? `Busca: ${q} | MyPortfy` : 'Busca | MyPortfy';
  }, [q]);

  const update = (
    next: Partial<{ q: string; type: SearchType; filters: SearchFilters }>,
  ) => {
    const merged = { q, type, filters, ...next };
    const search = new URLSearchParams();
    if (merged.q) search.set('q', merged.q);
    if (merged.type !== 'all') search.set('type', merged.type);
    // Só o que foge do padrão ocupa a URL (#1144).
    if (merged.filters.sort !== DEFAULT_SEARCH_FILTERS.sort) {
      search.set('sort', merged.filters.sort);
    }
    if (merged.filters.categoryId !== null) {
      search.set('categoryId', String(merged.filters.categoryId));
    }
    if (merged.filters.hasPhoto) search.set('hasPhoto', 'true');
    if (merged.filters.onlyWithPortfolio) {
      search.set('onlyWithPortfolio', 'true');
    }
    if (merged.filters.onlyNotFollowing) {
      search.set('onlyNotFollowing', 'true');
    }
    setParams(search);
  };

  const updateFilters = (next: Partial<SearchFilters>) =>
    update({ filters: { ...filters, ...next } });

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
          <>
            <FilterBar type={type} filters={filters} onChange={updateFilters} />
            <SearchResults
              key={`${q}|${type}|${JSON.stringify(filters)}`}
              q={q}
              type={type}
              filters={filters}
            />
          </>
        )}
      </Styled.Main>
    </>
  );
};
