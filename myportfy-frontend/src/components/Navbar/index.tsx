import { useContext } from "react";
import { useLocation } from "react-router-dom";
import { FaBars, FaPlus, FaSearch } from "react-icons/fa";

import { AuthContext } from "../../contexts/auth";
import LogoMP from "../../assets/images/logo.svg";
import PeopleAvatar from "../../assets/images/PeopleAvatar.svg";
import { Dropdown } from "../Dropdown";
import * as Styled from "./styles";

type NavbarProps = {
  toggle: () => void;
  isOpen: boolean;
  showSidebar: () => void;
  /** `navy` é o header da comunidade (feed), como na proposta. */
  variant?: "light" | "navy";
  search?: string;
  onSearchChange?: (value: string) => void;
  onNewPost?: () => void;
};

export const Navbar = ({
  toggle,
  isOpen,
  showSidebar,
  variant = "light",
  search,
  onSearchChange,
  onNewPost,
}: NavbarProps) => {
  const { logout, user } = useContext(AuthContext);
  const { pathname } = useLocation();
  const navy = variant === "navy";

  return (
    <Styled.Nav $navy={navy}>
      <Styled.NavbarContainer>
        <Styled.Brand to="/" $navy={navy} aria-label="MyPortfy — início">
          <img src={LogoMP} alt="" />
        </Styled.Brand>

        <Styled.NavMenu aria-label="Principal">
          <Styled.NavLinkItem to="/" $navy={navy} $active={pathname === "/"}>
            Início
          </Styled.NavLinkItem>
          <Styled.NavAnchor href="/#templates" $navy={navy}>
            Templates
          </Styled.NavAnchor>
          <Styled.NavLinkItem
            to="/feed"
            $navy={navy}
            $active={pathname === "/feed"}
          >
            Comunidade
          </Styled.NavLinkItem>
          <Styled.NavAnchor href="/#sobre" $navy={navy}>
            Sobre
          </Styled.NavAnchor>
        </Styled.NavMenu>

        {navy && onSearchChange && (
          <Styled.SearchBox>
            <FaSearch aria-hidden="true" />
            <input
              type="search"
              placeholder="Buscar publicações..."
              aria-label="Buscar publicações"
              value={search ?? ""}
              onChange={(event) => onSearchChange(event.target.value)}
            />
          </Styled.SearchBox>
        )}

        <Styled.Actions>
          {user ? (
            <>
              {onNewPost ? (
                <Styled.PrimaryButton type="button" onClick={onNewPost}>
                  <FaPlus aria-hidden="true" /> Nova publicação
                </Styled.PrimaryButton>
              ) : (
                <Styled.PrimaryLink to="/feed">Comunidade</Styled.PrimaryLink>
              )}
              <Styled.ProfileButton
                $navy={navy}
                type="button"
                onClick={toggle}
                aria-haspopup="menu"
                aria-expanded={isOpen}
              >
                <img src={user.profilePictureURL ?? PeopleAvatar} alt="" />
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
              <Styled.LoginLink to="/signin" $navy={navy}>
                Entrar
              </Styled.LoginLink>
              <Styled.PrimaryLink to="/signup">Começar grátis</Styled.PrimaryLink>
            </>
          )}
          <Styled.MobileButton
            type="button"
            onClick={showSidebar}
            aria-label="Abrir menu"
            $navy={navy}
          >
            <FaBars aria-hidden="true" />
          </Styled.MobileButton>
        </Styled.Actions>
      </Styled.NavbarContainer>
    </Styled.Nav>
  );
};
