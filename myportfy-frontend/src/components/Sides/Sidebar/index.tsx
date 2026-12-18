import { useContext, type MouseEvent } from "react";

// context
import { AuthContext } from "../../../contexts/auth";

// components
import {Button} from "../../Button";

// styles
import * as Styled from "./styles";

type SidebarProps = {
  isOpen: boolean;
  toggle: () => void;
};

export const Sidebar = ({ isOpen, toggle }: SidebarProps) => {
  const { logout, user } = useContext(AuthContext);

  const handleLogout = (e: MouseEvent<HTMLElement>) => {
    e.preventDefault();
    void logout();
  };

  return (
    <Styled.SidebarContainer $isOpen={isOpen} onClick={toggle}>
      <Styled.Icon onClick={toggle}>
        <Styled.CloseIcon />
      </Styled.Icon>
      <Styled.SidebarWrapper>
        <Styled.SidebarMenu>
          <Styled.SidebarLink to="/feed" onClick={toggle}>
            Comunidade
          </Styled.SidebarLink>
          <Styled.SidebarLink to="/" onClick={toggle}>
            Início
          </Styled.SidebarLink>
          <Styled.SidebarLink to="/editor" onClick={toggle}>
            Meu portfólio
          </Styled.SidebarLink>
          {user && (
            <>
              <Styled.SidebarLink to="/profile" onClick={toggle}>
                Perfil
              </Styled.SidebarLink>
              <Styled.SidebarLink to="/settings" onClick={toggle}>
                Configurações
              </Styled.SidebarLink>
            </>
          )}
        </Styled.SidebarMenu>
        {user ? (<>
        <Styled.SideBtnWrap>
          <Button type={"link"} background={true} to="/feed">
            Comunidade
          </Button>
        </Styled.SideBtnWrap>
        <Styled.SideBtnWrap >
          <Button background={false} onClick={(e) => handleLogout(e)}>
            Sair
          </Button>
        </Styled.SideBtnWrap></>) : (<>
        <Styled.SideBtnWrap>
          <Button type={"link"} background={true} to="/signin">
            Entrar
          </Button>
        </Styled.SideBtnWrap>
        <Styled.SideBtnWrap>
          <Button type={"link"} background={false} to="/signup">
            Cadastrar
          </Button>
        </Styled.SideBtnWrap> </>)}
      </Styled.SidebarWrapper>
    </Styled.SidebarContainer>
  );
};
