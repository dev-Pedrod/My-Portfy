import { Link } from 'react-router-dom';

import type { User } from '../../../../shared/types/user';
import { useAvatarResolver } from '../../../../shared/ui/useAvatarResolver';
import { ProfileLink } from '../../../../shared/ui/ProfileLink';
import * as Styled from './styles';

/** Card do perfil de quem está logado (ou convite ao visitante). */
export const ProfileCard = ({ user }: { user: User | null }) => {
  const avatarUrl = useAvatarResolver();
  return (
    <Styled.ProfileCard aria-label={user ? 'Seu perfil' : 'Visitante'}>
      <ProfileLink
        username={user?.username}
        ariaLabel={user ? 'Ver meu perfil' : undefined}
      >
        <Styled.ProfileAvatar src={avatarUrl(user)} alt="" />
      </ProfileLink>
      <Styled.ProfileName>
        <ProfileLink username={user?.username}>
          {user?.fullName || user?.username || 'Comunidade MyPortfy'}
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
            <Link to={`/p/${user.username}`}>Meu portfólio</Link>
          )}
          <Link to="/editor">Editar portfólio</Link>
          <Link to="/salvos">Salvos</Link>
          <Link to={`/u/${user.username}`}>Perfil</Link>
          <Link to={`/u/${user.username}?aba=configuracoes`}>
            Configurações
          </Link>
        </Styled.ProfileLinks>
      ) : (
        <Styled.ProfileLinks aria-label="Entrar na comunidade">
          <Link to="/signin">Entrar para interagir</Link>
          <Link to="/signup">Criar conta grátis</Link>
        </Styled.ProfileLinks>
      )}
    </Styled.ProfileCard>
  );
};
