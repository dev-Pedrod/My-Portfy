import type { MouseEvent, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import styled from 'styled-components';

const StyledLink = styled(Link)`
  color: inherit;
  text-decoration: none;
  border-radius: 0.4rem;
  &:hover {
    text-decoration: underline;
    text-underline-offset: 0.2rem;
  }
  &:focus-visible {
    outline: 0.2rem solid ${({ theme }) => theme.colors.mintDark};
    outline-offset: 0.2rem;
  }
`;

type Props = {
  username?: string | null;
  children: ReactNode;
  ariaLabel?: string;
  className?: string;
  onNavigate?: () => void;
};

/**
 * Nome/avatar de uma pessoa sempre levam ao perfil público dela
 * (/u/:username); o portfólio (/:username) fica no botão do perfil.
 * stopPropagation evita abrir o card/modal pai ao clicar na pessoa.
 * Sem username, renderiza só o conteúdo (nada de link quebrado).
 */
export const ProfileLink = ({
  username,
  children,
  ariaLabel,
  className,
  onNavigate,
}: Props) => {
  if (!username) return <span className={className}>{children}</span>;
  const handleClick = (event: MouseEvent) => {
    event.stopPropagation();
    onNavigate?.();
  };
  return (
    <StyledLink
      to={`/u/${encodeURIComponent(username)}`}
      className={className}
      aria-label={ariaLabel ?? `Ver perfil de @${username}`}
      onClick={handleClick}
    >
      {children}
    </StyledLink>
  );
};
