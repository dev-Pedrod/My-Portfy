import {
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { FaPlus } from 'react-icons/fa';
import { FiLayout, FiUsers } from 'react-icons/fi';

import { useAuth } from '../../../features/auth/hooks/useAuth';
import { NotificationBell } from '../../../features/notifications/components/NotificationBell';
import { useAvatarResolver } from '../../../shared/ui/useAvatarResolver';
import { useScrollChrome } from '../scrollChrome';
import * as Styled from './styles';

const TEXT_FIELD =
  'input:not([type="checkbox"]):not([type="radio"]):not([type="file"])' +
  ':not([type="button"]):not([type="submit"]), textarea, [contenteditable="true"]';

/**
 * A barra some com um diálogo aberto (o modal manda na tela) e com o
 * teclado virtual aberto (campo de texto focado), para não disputar
 * espaço com a digitação no celular.
 */
function useChromeHidden() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    const check = () =>
      setDialogOpen(Boolean(document.querySelector('[role="dialog"]')));
    check();
    const observer = new MutationObserver(check);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['role'],
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target as HTMLElement | null;
      setTyping(Boolean(target?.closest?.(TEXT_FIELD)));
    };
    const onFocusOut = () => setTyping(false);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, []);

  return dialogOpen || typing;
}

type NavbarBottomProps = {
  onNewPost?: () => void;
};

/**
 * Navegação inferior do celular: Comunidade, Portfólio, criar no centro
 * elevado, Notificações e Perfil. Só aparece logado e nas páginas com a
 * navbar principal — o portfólio público tem navegação própria.
 */
export const NavbarBottom = ({ onNewPost }: NavbarBottomProps) => {
  const avatarUrl = useAvatarResolver();
  const { user } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const hidden = useChromeHidden();
  // Recolhimento com a rolagem no celular (#758): mesmo progresso
  // compartilhado da navbar superior.
  const chrome = useScrollChrome();
  const bellItemRef = useRef<HTMLDivElement>(null);

  // Tocar no rótulo ou no espaço do item Notificações equivale a
  // tocar no sino: o clique é repassado ao botão, que é quem alterna
  // o painel (#608). Clique direto no botão não é repassado de novo.
  const forwardBellClick = (event: ReactMouseEvent) => {
    const button = bellItemRef.current?.querySelector('button');
    if (!button) return;
    if (event.target instanceof Node && button.contains(event.target)) {
      return;
    }
    button.click();
  };

  // Reserva o respiro inferior do conteúdo enquanto a barra existe.
  useEffect(() => {
    if (!user) return;
    document.body.classList.add('mp-has-bottom-nav');
    return () => document.body.classList.remove('mp-has-bottom-nav');
  }, [user]);

  if (!user || hidden) return null;

  const create = () => {
    if (onNewPost) {
      onNewPost();
    } else {
      navigate('/feed', { state: { compose: true } });
    }
  };

  const portfolioPath = `/p/${user.username}`;
  const profilePath = `/u/${user.username}`;

  return (
    <Styled.Bar $chrome={chrome} aria-label="Navegação inferior">
      <Styled.Items>
        <Styled.Item
          to="/feed"
          $active={pathname === '/feed'}
          aria-current={pathname === '/feed' ? 'page' : undefined}
        >
          <FiUsers aria-hidden="true" />
          <span>Comunidade</span>
        </Styled.Item>
        <Styled.Item
          to={portfolioPath}
          $active={pathname === portfolioPath}
          aria-current={pathname === portfolioPath ? 'page' : undefined}
        >
          <FiLayout aria-hidden="true" />
          <span>Portfólio</span>
        </Styled.Item>
        <Styled.CreateSlot>
          <Styled.CreateButton
            type="button"
            onClick={create}
            aria-label="Nova publicação"
          >
            <FaPlus aria-hidden="true" />
          </Styled.CreateButton>
        </Styled.CreateSlot>
        <Styled.BellItem
          ref={bellItemRef}
          data-notification-item=""
          onClick={forwardBellClick}
        >
          <NotificationBell />
          <span>Notificações</span>
        </Styled.BellItem>
        <Styled.Item
          to={profilePath}
          $active={pathname === profilePath}
          aria-current={pathname === profilePath ? 'page' : undefined}
        >
          <img src={avatarUrl(user)} alt="" />
          <span>Perfil</span>
        </Styled.Item>
      </Styled.Items>
    </Styled.Bar>
  );
};
