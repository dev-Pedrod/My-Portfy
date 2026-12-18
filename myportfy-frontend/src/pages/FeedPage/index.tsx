import { useCallback, useContext, useEffect, useState } from "react";

import { GridThreeColumn } from "../../components/Grids/GridThreeColumn";
import { Loading } from "../../components/Loading";
import { Navbar } from "../../components/Navbar";
import { NavbarBottom } from "../../components/NavbarBottom";
import { Post as PostComponent } from "../../components/Post/PostComponent";
import { PostInputComponent } from "../../components/Post/PostInput";
import { LeftSide } from "../../components/Sides/LeftSide";
import { RightSide } from "../../components/Sides/RightSide";
import { Sidebar } from "../../components/Sides/Sidebar";
import { AuthContext } from "../../contexts/auth";
import { useToast } from "../../contexts/toast";
import { getAllPosts } from "../../service/post.service";
import type { Page } from "../../types/page";
import type { Post } from "../../types/post";
import { getApiStatus } from "../../utils/api-error";
import { FeedMessage, Line } from "./styles";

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

  const toggleUpdated = useCallback(() => setUpdated((value) => !value), []);

  useEffect(() => {
    document.title = "Feed | MyPortfy";
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadPosts() {
      try {
        const postsPage = await getAllPosts();
        if (!cancelled) {
          setPage(postsPage);
          setLoadError(null);
        }
      } catch (error) {
        if (cancelled) {
          return;
        }
        if (getApiStatus(error) === 403 || getApiStatus(error) === 401) {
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
  }, [logout, showForm, updated, showToast]);

  if (loading) {
    return <Loading />;
  }

  return (
    <>
      <Navbar
        toggle={() => setDropdown((value) => !value)}
        isOpen={dropdown}
        showSidebar={() => setSidebar((value) => !value)}
      />
      <Sidebar
        isOpen={sidebar}
        toggle={() => setSidebar((value) => !value)}
      />
      <GridThreeColumn
        leftComponent={
          <LeftSide
            firstComponent="Teste primeiro componente teste primeiro componente"
            secondComponent="Teste segundo componente"
          />
        }
        middleComponent={
          <>
            <PostInputComponent
              showForm={showForm}
              toggle={() => setShowForm((value) => !value)}
            />
            <Line />
            {loadError && <FeedMessage role="alert">{loadError}</FeedMessage>}
            {!loadError && page?.content.length === 0 && (
              <FeedMessage>
                Nenhum post por aqui ainda. Que tal publicar o primeiro?
              </FeedMessage>
            )}
            {page?.content.map((post) => (
              <PostComponent
                key={post.id}
                props={post}
                toggleUpdated={toggleUpdated}
              />
            ))}
          </>
        }
        rightComponent={
          <RightSide
            Title="Testando lado direito"
            firstComponent="Teste Primeiro componente componente"
            secondComponent="Teste segundo componente"
          />
        }
      />
      <NavbarBottom />
    </>
  );
};
