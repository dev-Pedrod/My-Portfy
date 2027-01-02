import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  FaBookmark,
  FaCog,
  FaHome,
  FaLayerGroup,
  FaSignOutAlt,
  FaThLarge,
  FaUser,
  FaUsers,
} from 'react-icons/fa';

import { useAuth } from '../../../features/auth/hooks/useAuth';
import { useAvatarResolver } from '../../../shared/ui/useAvatarResolver';
import * as Styled from './styles';

type SidebarProps = {
  isOpen: boolean;
  toggle: () => void;
};

/**
 * Menu mobile em drawer lateral na identidade menta/navy: perfil no
 * topo, itens grandes com respiro, fecha no X, no fundo, com Esc e
 * arrastando para a direita.
 */
export const Sidebar = ({ isOpen, toggle }: SidebarProps) => {
  const { logout, user } = useAuth();
  const avatarUrl = useAvatarResolver();
  const { pathname } = useLocation();
  const [dragX, setDragX] = useState(0);
  const startXRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') toggle();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [isOpen, toggle]);

  const items = [
    { to: '/', label: 'Início', icon: <FaHome aria-hidden="true" /> },
    { to: '/feed', label: 'Comunidade', icon: <FaUsers aria-hidden="true" /> },
    {
      to: '/#templates',
      label: 'Templates',
      icon: <FaLayerGroup aria-hidden="true" />,
    },
    ...(user
      ? [
          {
            to: '/editor',
            label: 'Meu portfólio',
            icon: <FaThLarge aria-hidden="true" />,
          },
          {
            // Direto para a aba, sem passar pela rota de
            // redirecionamento (/profile): o desvio desmontava a
            // página atual e a rolagem se perdia no caminho (#1069).
            // É o mesmo destino dos atalhos do menu do perfil e do
            // cabeçalho do perfil.
            to: `/u/${user.username}?aba=editar`,
            label: 'Perfil',
            icon: <FaUser aria-hidden="true" />,
          },
          {
            to: '/salvos',
            label: 'Salvos',
            icon: <FaBookmark aria-hidden="true" />,
          },
          {
            to: `/u/${user.username}?aba=configuracoes`,
            label: 'Configurações',
            icon: <FaCog aria-hidden="true" />,
          },
        ]
      : []),
  ];

  if (!isOpen) return null;

  return (
    <>
      <Styled.Backdrop $isOpen={isOpen} aria-hidden="true" onClick={toggle} />
      <Styled.Drawer
        $isOpen={isOpen}
        $dragX={dragX}
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        aria-hidden={!isOpen}
        onTouchStart={(event) => {
          startXRef.current = event.touches[0].clientX;
        }}
        onTouchMove={(event) => {
          if (startXRef.current === null) return;
          setDragX(Math.max(0, event.touches[0].clientX - startXRef.current));
        }}
        onTouchEnd={() => {
          if (dragX > 80) toggle();
          setDragX(0);
          startXRef.current = null;
        }}
      >
        <Styled.Header>
          <Styled.Profile>
            <img src={avatarUrl(user)} alt="" />
            <div>
              <strong>{user?.fullName || user?.username || 'MyPortfy'}</strong>
              <span>{user ? `@${user.username}` : 'Crie seu portfólio'}</span>
            </div>
          </Styled.Profile>
          <Styled.CloseButton
            type="button"
            aria-label="Fechar menu"
            onClick={toggle}
          >
            <Styled.CloseIcon aria-hidden="true" />
          </Styled.CloseButton>
        </Styled.Header>

        <Styled.Menu aria-label="Principal">
          {items.map((item) => (
            <Styled.MenuLink
              key={item.to}
              to={item.to}
              $active={pathname === item.to}
              aria-current={pathname === item.to ? 'page' : undefined}
              onClick={toggle}
            >
              {item.icon}
              {item.label}
            </Styled.MenuLink>
          ))}
        </Styled.Menu>

        <Styled.Footer>
          {user ? (
            <>
              <Styled.PrimaryAction to="/feed" onClick={toggle}>
                Nova publicação
              </Styled.PrimaryAction>
              <Styled.GhostAction
                type="button"
                onClick={() => {
                  toggle();
                  void logout();
                }}
              >
                <FaSignOutAlt aria-hidden="true" /> Sair
              </Styled.GhostAction>
            </>
          ) : (
            <>
              <Styled.PrimaryAction to="/signup" onClick={toggle}>
                Começar grátis
              </Styled.PrimaryAction>
              <Styled.PrimaryAction to="/signin" onClick={toggle}>
                Entrar
              </Styled.PrimaryAction>
            </>
          )}
        </Styled.Footer>
      </Styled.Drawer>
    </>
  );
};
