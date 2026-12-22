import { useEffect } from 'react';

// icons
import { IoPersonCircleOutline } from 'react-icons/io5';
import { RiFileList2Line } from 'react-icons/ri';
import { BsGear } from 'react-icons/bs';
import { CgLogOut } from 'react-icons/cg';

// styles
import * as Styled from './styles';

type DropdownProps = {
  toggle: () => void;
  isOpen: boolean;
  logout: () => void;
  username?: string;
};

export const Dropdown = ({
  toggle,
  isOpen,
  logout,
  username,
}: DropdownProps) => {
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const closeOnOutsideClick = (event: MouseEvent) => {
      const modal = document.getElementById('dropdown');
      if (
        event.target instanceof HTMLElement &&
        modal !== null &&
        !modal.contains(event.target)
      ) {
        toggle();
      }
    };
    document.addEventListener('mouseup', closeOnOutsideClick);
    return () => document.removeEventListener('mouseup', closeOnOutsideClick);
  }, [isOpen, toggle]);

  return (
    <Styled.Container
      $isOpen={isOpen}
      onClick={() => toggle()}
      id="dropdown"
      role="menu"
      aria-label="Menu do usuário"
    >
      <Styled.DivArrow />
      <Styled.DivWrap>
        <Styled.LinkOptions
          to={username ? `/u/${username}?aba=editar` : '/signin'}
          role="menuitem"
        >
          <Styled.DivOptions>
            <Styled.DivIcon>
              <IoPersonCircleOutline aria-hidden="true" />
            </Styled.DivIcon>
            <Styled.DivText>
              <Styled.P>Perfil</Styled.P>
            </Styled.DivText>
          </Styled.DivOptions>
        </Styled.LinkOptions>

        <Styled.LinkOptions
          to={username ? `/${username}` : '/editor'}
          role="menuitem"
        >
          <Styled.DivOptions>
            <Styled.DivIcon>
              <RiFileList2Line aria-hidden="true" />
            </Styled.DivIcon>
            <Styled.DivText>
              <Styled.P>Portfólio</Styled.P>
            </Styled.DivText>
          </Styled.DivOptions>
        </Styled.LinkOptions>

        <Styled.LinkOptions
          to={username ? `/u/${username}?aba=configuracoes` : '/signin'}
          role="menuitem"
        >
          <Styled.DivOptions>
            <Styled.DivIcon>
              <BsGear aria-hidden="true" />
            </Styled.DivIcon>
            <Styled.DivText>
              <Styled.P>Configurações</Styled.P>
            </Styled.DivText>
          </Styled.DivOptions>
        </Styled.LinkOptions>

        <Styled.ButtonOptions
          type="button"
          role="menuitem"
          onClick={() => logout()}
        >
          <Styled.DivOptions>
            <Styled.DivIcon>
              <CgLogOut aria-hidden="true" />
            </Styled.DivIcon>
            <Styled.DivText>
              <Styled.P>Sair</Styled.P>
            </Styled.DivText>
          </Styled.DivOptions>
        </Styled.ButtonOptions>
      </Styled.DivWrap>
    </Styled.Container>
  );
};
