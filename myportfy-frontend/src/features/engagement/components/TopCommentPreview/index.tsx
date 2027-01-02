import styled, { css } from 'styled-components';

import { useAuth } from '../../../auth';
import { useAvatarResolver } from '../../../../shared/ui/useAvatarResolver';
import { timeDifference } from '../../../../shared/lib/time-difference';
import { ProfileLink } from '../../../../shared/ui/ProfileLink';
import { LinkifiedText } from '../../../../shared/mentions/LinkifiedText';
import { useQueuedReaction } from '../../reactions/useQueuedReaction';
import type { CommentPreview } from '../../types';
import { ReactionButton } from '../ReactionButton';

/**
 * Comentário mais relevante pré-carregado sob a publicação: seção
 * aberta, sem caixinha nem rótulo, com as ações completas. "Ver mais
 * comentários" e "Responder" abrem a conversa inteira.
 */
export const TopCommentPreview = ({
  comment,
  onOpenThread,
}: {
  comment: CommentPreview;
  onOpenThread: () => void;
}) => {
  const { user } = useAuth();
  // Reação pela fila em lote (#788): a prévia, que nem otimista era,
  // ganha o mesmo clique síncrono com overlay e reversão silenciosa
  // dos demais alvos.
  const { myReaction, reactionCount, toggle } = useQueuedReaction(
    { kind: 'COMMENT', id: comment.publicId },
    {
      mine: comment.myReaction,
      count: comment.reactionCount,
      summary: comment.reactionSummary,
    },
  );

  const avatarUrl = useAvatarResolver();

  const handleToggle = (emoji: string) => {
    if (!user) {
      onOpenThread();
      return;
    }
    toggle(emoji);
  };

  return (
    <Section aria-label="Comentário mais relevante">
      <Row>
        <ProfileLink
          username={comment.author?.username}
          ariaLabel={
            comment.author
              ? `Ver perfil de ${comment.author.fullName}`
              : undefined
          }
        >
          <Avatar src={avatarUrl(comment.author)} alt="" />
        </ProfileLink>
        <Body>
          <Header>
            <Name>
              <ProfileLink username={comment.author?.username}>
                {comment.author?.fullName}
              </ProfileLink>
            </Name>
            <Meta>
              <ProfileLink username={comment.author?.username}>
                @{comment.author?.username}
              </ProfileLink>
              {comment.createdAt
                ? ` • ${timeDifference(comment.createdAt)}`
                : ''}
            </Meta>
          </Header>
          {comment.content && (
            <Text>
              <LinkifiedText value={comment.content} />
            </Text>
          )}
          {comment.imageUrl && <Image src={comment.imageUrl} alt="" />}
          <Actions>
            <ReactionButton
              myReaction={myReaction}
              reactionCount={reactionCount}
              ariaLabel="Reagir ao comentário"
              onToggle={handleToggle}
            />
            {reactionCount > 0 && <Count>{reactionCount}</Count>}
            <ActionButton type="button" onClick={onOpenThread}>
              Responder
              {comment.replyCount > 0 ? ` (${comment.replyCount})` : ''}
            </ActionButton>
          </Actions>
        </Body>
      </Row>
      <MoreButton type="button" onClick={onOpenThread}>
        Ver mais comentários
      </MoreButton>
    </Section>
  );
};

const Section = styled.section`
  ${({ theme }) => css`
    position: relative;
    margin: 0.4rem 2rem 1.6rem 6.4rem;
    padding: 0.4rem 1.6rem 1.2rem;
    border-radius: 1.2rem;
    /* Um degrau só abaixo da div do post ('surfaceSunken'):
       no escuro o fundo da página ficava escuro demais (João,
       2026-12-27). */
    background: ${theme.colors.surfaceSunken};

    /* No mobile full-bleed (#673), o respiro interno é 1.6rem e a
       linha segue o recuo do autor (1.6 + avatar + folga). */
    @media (max-width: 820px) {
      margin: 0.4rem 1.6rem 1.6rem 6rem;
    }

    /* Linha de ligação do comentário em destaque à publicação. */
    &::before {
      content: '';
      position: absolute;
      left: -2.4rem;
      top: -0.4rem;
      width: 0.2rem;
      height: calc(100% + 0.4rem);
      background: ${theme.colors.border};
    }
  `}
`;
const Row = styled.div`
  display: flex;
  gap: 1rem;
  padding-top: 1.4rem;
`;
const Avatar = styled.img`
  width: 2.8rem;
  height: 2.8rem;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
`;
const Body = styled.div`
  min-width: 0;
  flex: 1;
`;
const Header = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.6rem;
`;
const Name = styled.span`
  ${({ theme }) => css`
    font-size: 1.45rem;
    font-weight: 700;
    color: ${theme.colors.navy};
    a {
      color: inherit;
      text-decoration: none;
    }
  `}
`;
const Meta = styled.span`
  ${({ theme }) => css`
    font-size: 1.3rem;
    color: ${theme.colors.textMuted};
    a {
      color: inherit;
      text-decoration: none;
    }
  `}
`;
const Text = styled.p`
  ${({ theme }) => css`
    margin-top: 0.3rem;
    font-size: 1.5rem;
    line-height: 1.55;
    color: ${theme.colors.text};
    overflow-wrap: anywhere;
    white-space: pre-line;
  `}
`;
const Image = styled.img`
  display: block;
  max-width: min(36rem, 100%);
  margin-top: 0.8rem;
  border-radius: 1.2rem;
`;
const Actions = styled.div`
  display: flex;
  align-items: center;
  gap: 0.8rem;
  margin-top: 0.4rem;
`;
const Count = styled.span`
  ${({ theme }) => css`
    font-size: 1.35rem;
    color: ${theme.colors.textMuted};
  `}
`;
const ActionButton = styled.button`
  ${({ theme }) => css`
    min-height: 4.4rem;
    padding: 0 0.8rem;
    border: none;
    background: none;
    font: inherit;
    font-size: 1.4rem;
    font-weight: 600;
    color: ${theme.colors.textMuted};
    cursor: pointer;
    &:hover {
      color: ${theme.colors.navy};
    }
  `}
`;
const MoreButton = styled.button`
  ${({ theme }) => css`
    min-height: 4.4rem;
    margin-top: 0.4rem;
    margin-left: -0.8rem;
    padding: 0 0.8rem;
    border: none;
    border-radius: ${theme.radii.pill};
    background: none;
    font: inherit;
    font-size: 1.45rem;
    font-weight: 700;
    color: ${theme.colors.textMuted};
    cursor: pointer;
    &:hover {
      background: ${theme.colors.surfaceMuted};
      color: ${theme.colors.navy};
    }
  `}
`;
