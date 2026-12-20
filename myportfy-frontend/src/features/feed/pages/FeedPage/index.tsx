import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { Loading } from "../../../../shared/ui/Loading";
import { Navbar } from "../../../../routes/layout/Navbar";
import { Post as PostComponent } from "../../components/PostComponent";
import { PostInputComponent } from "../../components/PostInput";
import { Sidebar } from "../../../../routes/layout/Sidebar";
import { useAuth } from "../../../auth";
import { useFeed, useInvalidateFeed } from "../../hooks/useFeed";
import { useFeedUiStore } from "../../store";
import type { Post } from "../../types/post";
import { resolveAvatarUrl } from "../../../../shared/lib/avatar";
import { ProfileLink } from "../../../../shared/ui/ProfileLink";
import { richTextPlainText } from "../../../../shared/rich-text/rich-text";
import * as Styled from "./styles";

/**
 * Chips de filtro da comunidade. São temas, não categorias do back
 * (não têm categoryId), então o filtro do chip é textual sobre a
 * página carregada. Busca de verdade é na tela /busca, no servidor.
 */
const FILTERS = [
  { id: "all", label: "Todos", terms: [] as string[] },
  { id: "portfolio", label: "Portfólio", terms: ["portfólio", "portfolio"] },
  { id: "feedback", label: "Feedback", terms: ["feedback", "opinião", "review"] },
  {
    id: "inspiration",
    label: "Inspiração",
    terms: ["inspiração", "inspiration", "design", "tendência", "trend"],
  },
  { id: "projects", label: "Projetos", terms: ["projeto", "project", "launch", "lançamento"] },
];

function postMatches(post: Post, terms: string[]) {
  const haystack = [
    post.title,
    richTextPlainText(post.content),
    post.description,
    post.author?.fullName ?? "",
    post.author?.username ?? "",
    ...(post.categories?.map((category) => category.name) ?? []),
  ]
    .join(" ")
    .toLowerCase();

  return terms.length === 0 || terms.some((term) => haystack.includes(term));
}

export const FeedPage = () => {
  const { user } = useAuth();
  const [showForm, setShowForm] = useState(false);
  const [dropdown, setDropdown] = useState(false);
  const [sidebar, setSidebar] = useState(false);
  const filter = useFeedUiStore((state) => state.filter);
  const setFilter = useFeedUiStore((state) => state.setFilter);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const categoryFilter = searchParams.get("category") ?? undefined;

  const toggleUpdated = useInvalidateFeed();
  const {
    data,
    isPending: loading,
    isError,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useFeed("", categoryFilter);
  const page = useMemo(() => {
    const seen = new Set<number | undefined>();
    const content = (data?.pages ?? []).flatMap((item) => item.content).filter((post) => {
      if (post.id !== undefined && seen.has(post.id)) return false;
      seen.add(post.id);
      return true;
    });
    return { content };
  }, [data]);
  // 401 é tratado pelo cliente HTTP (encerra a sessão); aqui só o
  // erro de carregamento vira mensagem na tela.
  const loadError = isError
    ? "Não foi possível carregar o feed. Tente novamente."
    : null;

  useEffect(() => {
    document.title = "Comunidade | MyPortfy";
  }, []);

  const visiblePosts = useMemo(() => {
    const active = FILTERS.find((item) => item.id === filter) ?? FILTERS[0];
    return (page?.content ?? []).filter((post) =>
      postMatches(post, active.terms),
    );
  }, [page, filter]);

  const suggestedAuthors = useMemo(() => {
    const seen = new Map<string, NonNullable<Post["author"]>>();
    for (const post of page?.content ?? []) {
      const author = post.author;
      if (author?.username && author.username !== user?.username) {
        seen.set(author.username, author);
      }
    }
    return [...seen.values()].slice(0, 5);
  }, [page, user?.username]);

  const topCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const post of page?.content ?? []) {
      for (const category of post.categories ?? []) {
        counts.set(category.name, (counts.get(category.name) ?? 0) + 1);
      }
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [page]);

  if (loading) {
    return <Loading />;
  }

  return (
    <>
      <Navbar
        toggle={() => setDropdown((value) => !value)}
        isOpen={dropdown}
        showSidebar={() => setSidebar((value) => !value)}
        onNewPost={() => setShowForm(true)}
      />
      <Sidebar
        isOpen={sidebar}
        toggle={() => setSidebar((value) => !value)}
      />

      <Styled.Main>
        <Styled.Layout>
          <Styled.ProfileCard aria-label={user ? "Seu perfil" : "Visitante"}>
            <ProfileLink username={user?.username} ariaLabel={user ? "Ver meu portfólio" : undefined}>
              <Styled.ProfileAvatar src={resolveAvatarUrl(user)} alt="" />
            </ProfileLink>
            <Styled.ProfileName>
              <ProfileLink username={user?.username}>
                {user?.fullName || user?.username || "Comunidade MyPortfy"}
              </ProfileLink>
            </Styled.ProfileName>
            {user?.username && (
              <Styled.ProfileUsername>
                <ProfileLink username={user.username}>@{user.username}</ProfileLink>
              </Styled.ProfileUsername>
            )}
            {user ? (
              <Styled.ProfileLinks aria-label="Atalhos do perfil">
                {user.username && (
                  <Link to={`/${user.username}`}>Meu portfólio</Link>
                )}
                <Link to="/editor">Editar portfólio</Link>
                <Link to="/profile">Perfil</Link>
                <Link to="/settings">Configurações</Link>
              </Styled.ProfileLinks>
            ) : (
              <Styled.ProfileLinks aria-label="Entrar na comunidade">
                <Link to="/signin">Entrar para interagir</Link>
                <Link to="/signup">Criar conta grátis</Link>
              </Styled.ProfileLinks>
            )}
          </Styled.ProfileCard>

          <Styled.CenterColumn>
          <Styled.Chips role="group" aria-label="Filtrar publicações">
            {FILTERS.map((item) => (
              <Styled.Chip
                key={item.id}
                type="button"
                $active={filter === item.id}
                aria-pressed={filter === item.id}
                onClick={() => setFilter(item.id)}
              >
                {item.label}
              </Styled.Chip>
            ))}
          </Styled.Chips>

          {categoryFilter && (
            <Styled.FeedMessage>
              Filtrando por #{categoryFilter}{" "}
              <button
                type="button"
                onClick={() => setSearchParams({})}
              >
                Limpar filtro
              </button>
            </Styled.FeedMessage>
          )}
          <PostInputComponent
            showForm={showForm}
            toggle={() => setShowForm((value) => !value)}
          />

          {loadError && (
            <Styled.FeedMessage role="alert">{loadError}</Styled.FeedMessage>
          )}
          {!loadError && page?.content.length === 0 && (
            <Styled.FeedMessage>
              Nenhum post por aqui ainda. Que tal publicar o primeiro?
            </Styled.FeedMessage>
          )}
          {!loadError &&
            page !== undefined &&
            page.content.length > 0 &&
            visiblePosts.length === 0 && (
              <Styled.FeedMessage>
                Nenhuma publicação encontrada para esse filtro.
              </Styled.FeedMessage>
            )}

          <Styled.Grid>
            {visiblePosts.map((post) => (
              <PostComponent
                key={post.id}
                props={post}
                toggleUpdated={toggleUpdated}
              />
            ))}
          </Styled.Grid>
          {hasNextPage && (
            <Styled.FeedMessage>
              <button type="button" disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}>
                {isFetchingNextPage ? "Carregando..." : "Carregar mais"}
              </button>
            </Styled.FeedMessage>
          )}
          </Styled.CenterColumn>

          <Styled.RightColumn aria-label="Sugestões da comunidade">
            {topCategories.length > 0 && (
              <>
                <h2>Categorias em alta</h2>
                <Styled.CategoryList>
                  {topCategories.map(([name, count]) => (
                    <li key={name}>
                      <button
                        type="button"
                        aria-label={`Filtrar por categoria ${name}`}
                        onClick={() =>
                          navigate(`/busca?q=${encodeURIComponent(name)}&type=posts`)
                        }
                      >
                        <span>{name}</span>
                        <span>{count}</span>
                      </button>
                    </li>
                  ))}
                </Styled.CategoryList>
              </>
            )}
            <h2>Criadores para conhecer</h2>
            {suggestedAuthors.length > 0 ? (
              <Styled.SuggestionList>
                {suggestedAuthors.map((author) => (
                  <Styled.SuggestionItem key={author.username}>
                    <ProfileLink username={author.username} ariaLabel={`Ver perfil de ${author.fullName}`}>
                      <img src={resolveAvatarUrl(author)} alt="" />
                    </ProfileLink>
                    <span className="who">
                      <span className="name">
                        <ProfileLink username={author.username}>{author.fullName}</ProfileLink>
                      </span>
                      <span className="username">
                        <ProfileLink username={author.username}>@{author.username}</ProfileLink>
                      </span>
                    </span>
                    <Link to={`/${author.username}`}>Ver portfólio</Link>
                  </Styled.SuggestionItem>
                ))}
              </Styled.SuggestionList>
            ) : (
              <p>Publique e interaja para conhecer outros criadores.</p>
            )}
          </Styled.RightColumn>
        </Styled.Layout>
      </Styled.Main>
    </>
  );
};
