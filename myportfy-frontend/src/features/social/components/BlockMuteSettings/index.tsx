import { useMutation, useQueryClient } from '@tanstack/react-query';

import { getApiErrorMessage } from '../../../../shared/api/api-error';
import { queryKeys } from '../../../../shared/api/query-keys';
import { useAvatarResolver } from '../../../../shared/ui/useAvatarResolver';
import { ProfileLink } from '../../../../shared/ui/ProfileLink';
import { useToast } from '../../../../shared/ui/toast';
import { unblockUser, unmuteUser } from '../../api/block-mute';
import { useBlockMuteList } from '../../hooks/useBlockMute';
import { useBlockMuteUiStore } from '../../store';
import type { BlockMuteKind, BlockMuteUser } from '../../types';
import * as Styled from './styles';

function expiryText(person: BlockMuteUser): string {
  if (!person.muteExpiresAt) return 'Silenciado até você dessilenciar';
  const date = new Date(person.muteExpiresAt);
  return Number.isNaN(date.getTime())
    ? 'Silenciado por tempo limitado'
    : `Silenciado até ${date.toLocaleDateString('pt-BR')}`;
}

const BlockMuteList = ({ kind }: { kind: BlockMuteKind }) => {
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const avatarUrl = useAvatarResolver();
  const query = useBlockMuteList(kind);
  const people = query.data?.pages.flatMap((page) => page.items) ?? [];
  const isMuted = kind === 'muted';

  const undo = useMutation({
    mutationFn: async (username: string) => {
      if (isMuted) await unmuteUser(username);
      else await unblockUser(username);
    },
    onSuccess: (_state, username) => {
      useBlockMuteUiStore
        .getState()
        .setOverride(username, isMuted ? { muted: false } : { blocked: false });
      void queryClient.invalidateQueries({ queryKey: ['block-mute'] });
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.notifications,
      });
      showToast(
        isMuted
          ? `Você dessilenciou @${username}.`
          : `Você desbloqueou @${username}.`,
        true,
      );
    },
    onError: (error) => {
      showToast(
        getApiErrorMessage(
          error,
          isMuted
            ? 'Não foi possível dessilenciar.'
            : 'Não foi possível desbloquear.',
        ),
        false,
      );
    },
  });

  return (
    <Styled.Section
      aria-label={isMuted ? 'Pessoas silenciadas' : 'Pessoas bloqueadas'}
    >
      <Styled.SectionTitle>
        {isMuted ? 'Silenciados' : 'Bloqueados'}
      </Styled.SectionTitle>
      <Styled.SectionText>
        {isMuted
          ? 'Quem você silenciou não aparece no seu feed, na busca nem nas suas notificações. A pessoa não sabe disso.'
          : 'Quem você bloqueou não interage com você e o conteúdo um do outro some do feed e da busca. O portfólio continua visível.'}
      </Styled.SectionText>
      {query.isPending ? (
        <Styled.Empty>Carregando...</Styled.Empty>
      ) : query.isError ? (
        <Styled.Empty>
          Não foi possível carregar agora.{' '}
          <button type="button" onClick={() => void query.refetch()}>
            Tentar novamente
          </button>
        </Styled.Empty>
      ) : people.length === 0 ? (
        <Styled.Empty>
          {isMuted
            ? 'Você não silenciou ninguém.'
            : 'Você não bloqueou ninguém.'}
        </Styled.Empty>
      ) : (
        <>
          <Styled.List>
            {people.map((person) => (
              <Styled.Item key={person.publicId}>
                <ProfileLink
                  username={person.username}
                  ariaLabel={`Ver perfil de ${person.fullName || person.username}`}
                >
                  <img src={avatarUrl(person)} alt="" />
                </ProfileLink>
                <Styled.Person>
                  <Styled.Name>
                    <ProfileLink username={person.username}>
                      {person.fullName || person.username}
                    </ProfileLink>
                  </Styled.Name>
                  <Styled.Meta>
                    @{person.username}
                    {isMuted ? ` · ${expiryText(person)}` : ''}
                  </Styled.Meta>
                </Styled.Person>
                <Styled.UndoButton
                  type="button"
                  disabled={undo.isPending}
                  aria-label={`${isMuted ? 'Dessilenciar' : 'Desbloquear'} ${
                    person.fullName || person.username
                  }`}
                  onClick={() => undo.mutate(person.username)}
                >
                  {isMuted ? 'Dessilenciar' : 'Desbloquear'}
                </Styled.UndoButton>
              </Styled.Item>
            ))}
          </Styled.List>
          {query.hasNextPage && (
            <Styled.MoreButton
              type="button"
              disabled={query.isFetchingNextPage}
              onClick={() => void query.fetchNextPage()}
            >
              {query.isFetchingNextPage ? 'Carregando...' : 'Carregar mais'}
            </Styled.MoreButton>
          )}
        </>
      )}
    </Styled.Section>
  );
};

/** Listas de silenciados e bloqueados com desfazer (Configurações). */
export const BlockMuteSettings = () => (
  <>
    <BlockMuteList kind="muted" />
    <BlockMuteList kind="blocked" />
  </>
);
