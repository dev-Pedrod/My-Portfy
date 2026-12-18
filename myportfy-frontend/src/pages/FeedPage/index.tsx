import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { FaPlus } from "react-icons/fa";

import { Loading } from "../../components/Loading";
import { Navbar } from "../../components/Navbar";
import { Post as PostComponent } from "../../components/Post/PostComponent";
import { PostInputComponent } from "../../components/Post/PostInput";
import { Sidebar } from "../../components/Sides/Sidebar";
import { AuthContext } from "../../contexts/auth";
import { useToast } from "../../contexts/toast";
import { getAllPosts } from "../../service/post.service";
import type { Page } from "../../types/page";
import type { Post } from "../../types/post";
import { getApiStatus } from "../../utils/api-error";
import * as Styled from "./styles";

/**
 * Chips de filtro da comunidade. São temas, não categorias do back
 * (não têm categoryId), então o filtro do chip é textual: procura os
 * termos no título, conteúdo, descrição e nomes de categoria do post.
 * A busca, por outro lado, vai para a API (`?search=`, com debounce)
 * e também é aplicada aqui — assim o resultado é o mesmo mesmo se a
 * API ignorar o parâmetro, e busca + categoria sempre se combinam.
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

function postMatches(post: Post, terms: string[], search: string) {
  const haystack = [
    post.title,
    post.content,
    post.description,
    post.author?.fullName ?? "",
    post.author?.username ?? "",
    ...(post.categories?.map((category) => category.name) ?? []),
  ]
    .join(" ")
    .toLowerCase();

  const matchesFilter =
    terms.length === 0 || terms.some((term) => haystack.includes(term));
  const matchesSearch =
    search.trim() === "" || haystack.includes(search.trim().toLowerCase());
  return matchesFilter && matchesSearch;
}

export const FeedPage = () => {
  const { logout } = useContext(AuthContext);
  const { showToast } = useToast();
  const [page, setPage] = useState<Page<Post> | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [dropdown, setDropdown] = useState(false);
  const [sidebar, setSidebar] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [updated, setUpdated] = useState(false);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  // Busca enviada à API, com debounce leve para não disparar uma
  // requisição por tecla. O filtro client-side usa `search` na hora,
  // então a lista responde imediatamente e a API confirma em seguida.
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const toggleUpdated = useCallback(() => setUpdated((value) => !value), []);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    document.title = "Comunidade | MyPortfy";
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadPosts() {
      try {
        const postsPage = await getAllPosts({ search: debouncedSearch });
        if (!cancelled) {
          setPage(postsPage);
          setLoadError(null);
        }
      } catch (error) {
        if (cancelled) {
          return;
        }
        // Só 401 (sessão inválida/expirada) desloga. 403 é falta de
        // permissão para a ação e não pode derrubar a sessão (#50).
        if (getApiStatus(error) === 401) {
          showToast("Você foi desconectado por motivos de segurança.", false);
          await logout();
          return;
        }
        setLoadError("Não foi possível carregar o feed. Tente novamente.");
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadPosts();
    return () => {
      cancelled = true;
    };
  }, [logout, showForm, updated, showToast, debouncedSearch]);

  // Buscar NÃO reseta a categoria ativa: busca e chip se combinam
  // (postMatches exige os dois) e o chip continua selecionado (#56).
  const handleSearchChange = useCallback((value: string) => {
    setSearch(value);
  }, []);

  const visiblePosts = useMemo(() => {
    const active = FILTERS.find((item) => item.id === filter) ?? FILTERS[0];
    return (page?.content ?? []).filter((post) =>
      postMatches(post, active.terms, search),
    );
  }, [page, filter, search]);

  if (loading) {
    return <Loading />;
  }

  return (
    <>
      <Navbar
        toggle={() => setDropdown((value) => !value)}
        isOpen={dropdown}
        showSidebar={() => setSidebar((value) => !value)}
        search={search}
        onSearchChange={handleSearchChange}
        onNewPost={() => setShowForm(true)}
      />
      <Sidebar
        isOpen={sidebar}
        toggle={() => setSidebar((value) => !value)}
      />

      <Styled.Main>
        <Styled.Header>
          <div>
            <Styled.Title>Comunidade</Styled.Title>
            <Styled.Subtitle>
              Compartilhe seu trabalho, receba feedback e encontre
              inspiração de outros criadores.
            </Styled.Subtitle>
          </div>
          <Styled.CreateButton type="button" onClick={() => setShowForm(true)}>
            <FaPlus aria-hidden="true" /> Criar publicação
          </Styled.CreateButton>
        </Styled.Header>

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
          page !== null &&
          page.content.length > 0 &&
          visiblePosts.length === 0 && (
            <Styled.FeedMessage>
              Nenhuma publicação encontrada para esse filtro. Tente outro
              termo ou limpe a busca.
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
      </Styled.Main>
    </>
  );
};
