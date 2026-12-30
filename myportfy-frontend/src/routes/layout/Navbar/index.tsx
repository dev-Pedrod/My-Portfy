import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { FaBars, FaSearch } from 'react-icons/fa';
import { FiHome, FiInfo, FiLayout, FiPlus, FiUsers } from 'react-icons/fi';

import { useAuth } from '../../../features/auth/hooks/useAuth';
import { BrandLogo, BrandLogoMark } from '../../../shared/ui/BrandLogo';
import { Dropdown } from '../../../shared/ui/Dropdown';
import { NotificationBell } from '../../../features/notifications/components/NotificationBell';
import { NavbarBottom } from '../NavbarBottom';
import { useScrollChrome } from '../scrollChrome';
import { useAvatarResolver } from '../../../shared/ui/useAvatarResolver';
import * as Styled from './styles';

type NavbarProps = {
  toggle?: () => void;
  isOpen?: boolean;
  showSidebar?: () => void;
  onNewPost?: () => void;
};

export const Navbar = ({
  toggle = () => {},
  isOpen = false,
  showSidebar,
  onNewPost,
}: NavbarProps) => {
  const { logout, user } = useAuth();
  const avatarUrl = useAvatarResolver();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [searchDraft, setSearchDraft] = useState('');
  // Recolhimento com a rolagem no celular (#758): progresso
  // compartilhado com o menu inferior.
  const chrome = useScrollChrome();

  // A busca é feita no servidor, na tela /busca — a navbar só leva
  // o termo para lá, sem filtrar nada localmente.
  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    const term = searchDraft.trim();
    navigate(term ? `/busca?q=${encodeURIComponent(term)}` : '/busca');
  };

  return (
    <>
      <Styled.Nav $chrome={chrome}>
        <Styled.NavbarContainer>
          <Styled.Brand to="/feed" aria-label="MyPortfy: Comunidade">
            <BrandLogo className="brand-full" />
            <BrandLogoMark className="brand-mark" />
          </Styled.Brand>

          <Styled.SearchBox as="form" onSubmit={submitSearch} role="search">
            <input
              type="search"
              placeholder="Buscar usuários, postagens e portfólios"
              aria-label="Buscar usuários, postagens e portfólios"
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
            />
            <Styled.SearchSubmitButton
              type="submit"
              aria-label="Buscar"
              title="Buscar"
            >
              <FaSearch aria-hidden="true" />
            </Styled.SearchSubmitButton>
          </Styled.SearchBox>

          <Styled.NavMenu aria-label="Principal">
            <Styled.NavLinkItem
              to="/"
              $active={pathname === '/'}
              aria-current={pathname === '/' ? 'page' : undefined}
            >
              <FiHome aria-hidden="true" />
              <span>Início</span>
            </Styled.NavLinkItem>
            <Styled.NavAnchor href="/#templates">
              <FiLayout aria-hidden="true" />
              <span>Templates</span>
            </Styled.NavAnchor>
            <Styled.NavLinkItem
              to="/feed"

              $active={pathname === '/feed'}
              aria-current={pathname === '/feed' ? 'page' : undefined}
            >
              <FiUsers aria-hidden="true" />
              <span>Comunidade</span>
            </Styled.NavLinkItem>
            <Styled.NavAnchor href="/#sobre">
              <FiInfo aria-hidden="true" />
              <span>Sobre</span>
            </Styled.NavAnchor>

            {user ? (
              <>
                {onNewPost && (
                  <Styled.NavButtonItem type="button" onClick={onNewPost}>
                    <FiPlus aria-hidden="true" />
                    <span>Publicar</span>
                  </Styled.NavButtonItem>
                )}
                <Styled.TopOnly>
                  <NotificationBell withLabel />
                </Styled.TopOnly>
                <Styled.ProfileButton
                  type="button"
                  onClick={toggle}
                  aria-haspopup="menu"
                  aria-expanded={isOpen}
                >
                  <img src={avatarUrl(user)} alt="" />
                  <span>{user.username}</span>
                </Styled.ProfileButton>
                <Dropdown
                  toggle={toggle}
                  isOpen={isOpen}
                  logout={() => void logout()}
                  username={user.username}
                />
              </>
            ) : (
              <>
                <Styled.LoginLink to="/signin">Entrar</Styled.LoginLink>
                <Styled.PrimaryLink to="/signup">
                  Começar grátis
                </Styled.PrimaryLink>
              </>
            )}
            {/* Sem showSidebar não há drawer nesta página: o botão
                nem renderiza, em vez de renderizar morto (#1077). */}
            {showSidebar && (
              <Styled.MobileButton
                type="button"
                onClick={showSidebar}
                aria-label="Abrir menu"
              >
                <FaBars aria-hidden="true" />
              </Styled.MobileButton>
            )}
          </Styled.NavMenu>
        </Styled.NavbarContainer>
      </Styled.Nav>
      {user && <NavbarBottom onNewPost={onNewPost} />}
    </>
  );
};
