import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { createPortal } from 'react-dom';
import type { FetchStatus } from '@tanstack/react-query';
import { FiCheck, FiSearch, FiSliders, FiX } from 'react-icons/fi';

import { Navbar } from '../../../../routes/layout/Navbar';
import { Sidebar } from '../../../../routes/layout/Sidebar';
import { useDialogFocus } from '../../../../shared/ui/useDialogFocus';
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

/**
 * Estado de uma seção a partir da sua query: pendente buscando é
 * carregando; pendente parada (fetchStatus idle) é a query
 * desabilitada, que vale vazia (é a seção fora da exceção sem
 * termo da #1196); erro sem dado é erro da seção; com dado, é o
 * conteúdo que manda.
 */
function sectionStatus(
  query: {
    isPending: boolean;
    fetchStatus: FetchStatus;
    isError: boolean;
    data: unknown;
  },
  itemCount: number,
): SectionStatus {
  if (query.isPending) {
    return query.fetchStatus === 'idle' ? 'empty' : 'loading';
  }
  if (query.isError && !query.data) return 'error';
  return itemCount === 0 ? 'empty' : 'filled';
}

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
 * Filtro ativo para liberar a busca sem termo (#1229): qualquer
 * filtro de conteúdo fora do padrão sustenta a pesquisa sozinho.
 * A ordenação fica de fora: ela não filtra nada, sozinha listaria
 * tudo. É a mesma régua do SearchService no back.
 */
function hasActiveFilters(filters: SearchFilters): boolean {
  return (
    filters.categoryId !== null ||
    filters.hasPhoto ||
    filters.onlyWithPortfolio ||
    filters.onlyNotFollowing
  );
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
 * Filtros ativos da busca na forma de chips removíveis: só os que
 * fogem do padrão e só os que valem para a aba ativa (categoria e
 * foto nas postagens, portfólio e não seguidos nos usuários,
 * ordenação em todas). É a mesma lista que o selo do botão
 * Filtros conta.
 */
function activeFilterChips(
  type: SearchType,
  filters: SearchFilters,
  categoryName: string | null,
): Array<{ key: string; label: string; clear: Partial<SearchFilters> }> {
  const showUsers = type === 'all' || type === 'users';
  const showPosts = type === 'all' || type === 'posts';
  const chips: Array<{
    key: string;
    label: string;
    clear: Partial<SearchFilters>;
  }> = [];

  if (filters.sort !== DEFAULT_SEARCH_FILTERS.sort) {
    const option = SORT_OPTIONS.find((item) => item.id === filters.sort);
    chips.push({
      key: 'sort',
      label: option?.label ?? filters.sort,
      clear: { sort: DEFAULT_SEARCH_FILTERS.sort },
    });
  }
  if (showPosts && filters.categoryId !== null) {
    chips.push({
      key: 'category',
      label: categoryName ?? 'Categoria',
      clear: { categoryId: null },
    });
  }
  if (showPosts && filters.hasPhoto) {
    chips.push({
      key: 'hasPhoto',
      label: 'Somente com foto',
      clear: { hasPhoto: false },
    });
  }
  if (showUsers && filters.onlyWithPortfolio) {
    chips.push({
      key: 'onlyWithPortfolio',
      label: 'Somente com portfólio',
      clear: { onlyWithPortfolio: false },
    });
  }
  if (showUsers && filters.onlyNotFollowing) {
    chips.push({
      key: 'onlyNotFollowing',
      label: 'Somente quem não sigo',
      clear: { onlyNotFollowing: false },
    });
  }
  return chips;
}

/**
 * Linha única de filtros da busca: o botão Filtros (com o selo da
 * contagem de ativos) abre a folha de filtros, e os filtros ativos
 * aparecem ao lado como chips pequenos removíveis. Os parâmetros
 * continuam os da #1144: nada é filtrado localmente, cada mudança
 * vai para a URL e a busca refaz no servidor.
 */
function FilterControls({
  type,
  filters,
  onChange,
}: {
  type: SearchType;
  filters: SearchFilters;
  onChange: (next: Partial<SearchFilters>) => void;
}) {
  const categories = useCategories();
  const [open, setOpen] = useState(false);
  const categoryName =
    categories.data?.find((category) => category.id === filters.categoryId)
      ?.name ?? null;
  const chips = activeFilterChips(type, filters, categoryName);

  return (
    <Styled.FilterBar>
      <Styled.FiltersButton
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <FiSliders aria-hidden="true" size={17} />
        Filtros
        {chips.length > 0 && (
          <Styled.FiltersBadge>{chips.length}</Styled.FiltersBadge>
        )}
      </Styled.FiltersButton>

      {chips.map((chip) => (
        <Styled.ActiveChip key={chip.key}>
          {chip.label}
          <button
            type="button"
            aria-label={`Remover filtro ${chip.label}`}
            onClick={() => onChange(chip.clear)}
          >
            <FiX aria-hidden="true" size={14} />
          </button>
        </Styled.ActiveChip>
      ))}

      {open && (
        <FilterSheet
          type={type}
          filters={filters}
          onClose={() => setOpen(false)}
          onApply={(next) => {
            onChange(next);
            setOpen(false);
          }}
        />
      )}
    </Styled.FilterBar>
  );
}

/**
 * Folha de filtros: no celular sobe de baixo, no desktop é um
 * painel central. Edita uma cópia local dos filtros e só aplica
 * no botão Aplicar; fechar (x, fundo ou Esc) descarta a cópia.
 * Os grupos levam o nome da seção a que filtram (#1197): Gerais
 * (a ordenação, que vale para todas), Postagens (categoria e
 * foto) e Usuários (portfólio e não seguidos); cada grupo só
 * aparece quando vale para a aba ativa. Portfólios não têm
 * grupo próprio porque o modelo atual não guarda filtro de
 * portfólio: a tela não oferece o que o servidor não tem (#1144).
 */
function FilterSheet({
  type,
  filters,
  onClose,
  onApply,
}: {
  type: SearchType;
  filters: SearchFilters;
  onClose: () => void;
  onApply: (next: SearchFilters) => void;
}) {
  const categories = useCategories();
  const [draft, setDraft] = useState<SearchFilters>(filters);
  const showUsers = type === 'all' || type === 'users';
  const showPosts = type === 'all' || type === 'posts';
  // Diálogo modal no padrão do produto: foco preso dentro, Esc
  // fecha e o foco volta para o botão Filtros ao fechar.
  const panelRef = useDialogFocus<HTMLDivElement>(onClose);

  const patch = (next: Partial<SearchFilters>) =>
    setDraft((current) => ({ ...current, ...next }));

  return createPortal(
    <Styled.SheetOverlay onClick={onClose}>
      <Styled.SheetPanel
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Filtros da busca"
        onClick={(event) => event.stopPropagation()}
      >
        <Styled.SheetHeader>
          <h2>Filtros</h2>
          <button type="button" aria-label="Fechar filtros" onClick={onClose}>
            <FiX aria-hidden="true" size={20} />
          </button>
        </Styled.SheetHeader>

        <Styled.SheetBody>
          {/* #1197: o diálogo separa o que é geral (vale para todas
              as seções) do que é de cada seção, com o nome da seção
              no grupo: filtro de postagem não se apresenta como se
              filtrasse usuários e portfólios. */}
          <Styled.SheetSection>
            <Styled.SheetSectionLabel>Gerais</Styled.SheetSectionLabel>
            <Styled.OptionList role="group" aria-label="Ordenar resultados">
              {SORT_OPTIONS.map((option) => (
                <Styled.OptionRow
                  key={option.id}
                  type="button"
                  aria-pressed={draft.sort === option.id}
                  $active={draft.sort === option.id}
                  onClick={() => patch({ sort: option.id })}
                >
                  {option.label}
                  {draft.sort === option.id && (
                    <FiCheck aria-hidden="true" size={18} />
                  )}
                </Styled.OptionRow>
              ))}
            </Styled.OptionList>
          </Styled.SheetSection>

          {showPosts && (
            <Styled.SheetSection>
              <Styled.SheetSectionLabel>Postagens</Styled.SheetSectionLabel>
              {categories.data && (
                <Styled.ChipGrid
                  role="group"
                  aria-label="Categoria das postagens"
                >
                  <Styled.FilterChip
                    type="button"
                    aria-pressed={draft.categoryId === null}
                    $active={draft.categoryId === null}
                    onClick={() => patch({ categoryId: null })}
                  >
                    Todas
                  </Styled.FilterChip>
                  {categories.data.map((category) => (
                    <Styled.FilterChip
                      key={category.id}
                      type="button"
                      aria-pressed={draft.categoryId === category.id}
                      $active={draft.categoryId === category.id}
                      onClick={() => patch({ categoryId: category.id })}
                    >
                      {category.name}
                    </Styled.FilterChip>
                  ))}
                </Styled.ChipGrid>
              )}
              <Styled.SwitchRow>
                <span>Somente com foto</span>
                <Styled.Switch
                  type="button"
                  role="switch"
                  aria-checked={draft.hasPhoto}
                  aria-label="Somente com foto"
                  $on={draft.hasPhoto}
                  onClick={() => patch({ hasPhoto: !draft.hasPhoto })}
                />
              </Styled.SwitchRow>
            </Styled.SheetSection>
          )}

          {showUsers && (
            <Styled.SheetSection>
              <Styled.SheetSectionLabel>Usuários</Styled.SheetSectionLabel>
              <Styled.SwitchRow>
                <span>Somente com portfólio</span>
                <Styled.Switch
                  type="button"
                  role="switch"
                  aria-checked={draft.onlyWithPortfolio}
                  aria-label="Somente com portfólio"
                  $on={draft.onlyWithPortfolio}
                  onClick={() =>
                    patch({
                      onlyWithPortfolio: !draft.onlyWithPortfolio,
                    })
                  }
                />
              </Styled.SwitchRow>
              <Styled.SwitchRow>
                <span>Somente quem não sigo</span>
                <Styled.Switch
                  type="button"
                  role="switch"
                  aria-checked={draft.onlyNotFollowing}
                  aria-label="Somente quem não sigo"
                  $on={draft.onlyNotFollowing}
                  onClick={() =>
                    patch({
                      onlyNotFollowing: !draft.onlyNotFollowing,
                    })
                  }
                />
              </Styled.SwitchRow>
            </Styled.SheetSection>
          )}
        </Styled.SheetBody>

        <Styled.SheetFooter>
          <Styled.ClearFiltersButton
            type="button"
            onClick={() => setDraft(DEFAULT_SEARCH_FILTERS)}
          >
            Limpar filtros
          </Styled.ClearFiltersButton>
          <Styled.ApplyFiltersButton
            type="button"
            onClick={() => onApply(draft)}
          >
            Aplicar
          </Styled.ApplyFiltersButton>
        </Styled.SheetFooter>
      </Styled.SheetPanel>
    </Styled.SheetOverlay>,
    document.body,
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
  const status = sectionStatus(query, items.length);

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
  const status = sectionStatus(query, items.length);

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
  const status = sectionStatus(query, items.length);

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
    // Sem termo (chegada por filtro, #1196), a mensagem fala dos
    // filtros: citar o termo vazio não diria nada a quem chegou.
    return (
      <Styled.Message>
        {q.trim()
          ? `Nenhum resultado para “${q}”. Tente outro termo.`
          : 'Nenhum resultado para os filtros selecionados.'}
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
        <Styled.SearchForm onSubmit={submit} role="search">
          <input
            type="search"
            aria-label="Buscar usuários, postagens e portfólios"
            placeholder="Buscar usuários, postagens e portfólios..."
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
          {draft && (
            <Styled.ClearButton
              type="button"
              aria-label="Limpar busca"
              title="Limpar busca"
              onClick={() => {
                setDraft('');
                if (q) update({ q: '' });
              }}
            >
              <FiX aria-hidden="true" size={18} />
            </Styled.ClearButton>
          )}
          <Styled.SearchButton type="submit" aria-label="Buscar" title="Buscar">
            <FiSearch aria-hidden="true" size={20} />
          </Styled.SearchButton>
        </Styled.SearchForm>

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

        {/* #1229: o botão Filtros é fixo na tela, inclusive antes de
            digitar; o aviso das letras mínimas só aparece quando não
            há termo suficiente nem filtro ativo. */}
        <FilterControls
          type={type}
          filters={filters}
          onChange={updateFilters}
        />
        {q.trim().length < MIN_SEARCH_TERM_LENGTH &&
        !hasActiveFilters(filters) ? (
          <Styled.Message>
            Digite pelo menos {MIN_SEARCH_TERM_LENGTH} letras para buscar.
          </Styled.Message>
        ) : (
          <SearchResults
            key={`${q}|${type}|${JSON.stringify(filters)}`}
            q={q}
            type={type}
            filters={filters}
          />
        )}
      </Styled.Main>
    </>
  );
};
