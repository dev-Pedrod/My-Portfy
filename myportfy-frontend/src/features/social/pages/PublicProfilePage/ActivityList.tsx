import { Link } from 'react-router-dom';
import { FaBolt, FaCommentAlt, FaUserPlus } from 'react-icons/fa';

import { timeDifference } from '../../../../shared/lib/time-difference';
import { Post as PostComponent } from '../../../feed/components/PostComponent';
import { ProfileLink } from '../../../../shared/ui/ProfileLink';
import { TopCommentPreview } from '../../../engagement/components/TopCommentPreview';
import type { UserActivity } from '../../types';
import { NotificationSkeleton } from '../../../../shared/ui/Skeleton';
import * as Styled from './styles';

function activityText(activity: UserActivity) {
  if (activity.type === 'FOLLOW') {
    return (
      <>
        Começou a seguir{' '}
        {activity.targetUsername ? (
          <ProfileLink username={activity.targetUsername}>
            {activity.targetFullName ?? `@${activity.targetUsername}`}
          </ProfileLink>
        ) : (
          'alguém'
        )}
      </>
    );
  }
  const verb = activity.type === 'REACTION' ? 'Reagiu a' : 'Comentou em';
  return (
    <>
      {verb}{' '}
      {activity.postPublicId ? (
        <Link to={`/post/${activity.postPublicId}`}>
          {activity.postTitle?.trim() || 'uma publicação'}
        </Link>
      ) : (
        'uma publicação'
      )}
    </>
  );
}

const activityIcon = (type: UserActivity['type']) => {
  if (type === 'FOLLOW') return <FaUserPlus aria-hidden="true" />;
  if (type === 'COMMENT') return <FaCommentAlt aria-hidden="true" />;
  return <FaBolt aria-hidden="true" />;
};

type ActivityListProps = {
  username: string;
  displayName: string;
  activities: UserActivity[];
  totalPublicationActivities: number;
  isLoading: boolean;
  showAll: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onShowAll: () => void;
  onLoadMore: () => void;
  onOpenPost: (postId: string) => void;
  onRefresh: () => void;
};

/** Interações públicas do perfil (reações e comentários, sem follows). */
export const ActivityList = ({
  username,
  displayName,
  activities,
  totalPublicationActivities,
  isLoading,
  showAll,
  hasNextPage,
  isFetchingNextPage,
  onShowAll,
  onLoadMore,
  onOpenPost,
  onRefresh,
}: ActivityListProps) => (
  <>
    <Styled.SectionTitle>Interações</Styled.SectionTitle>
    {isLoading && activities.length === 0 && <NotificationSkeleton count={3} />}
    {activities.length === 0 && !isLoading && (
      <Styled.Message>Nenhuma interação pública por aqui ainda.</Styled.Message>
    )}
    {activities.length > 0 && (
      <Styled.ActivityList aria-label={`Interações de ${displayName}`}>
        {activities.map((activity) => (
          <Styled.ActivityItem
            key={`${activity.type}-${activity.createdAt}-${activity.postPublicId ?? activity.targetUsername ?? ''}`}
          >
            {activityIcon(activity.type)}
            <span>
              <ProfileLink username={username}>{displayName}</ProfileLink>{' '}
              {activityText(activity)}
              <small>{timeDifference(activity.createdAt)}</small>
            </span>
            {activity.post && (
              <Styled.ActivityPost>
                <PostComponent
                  props={activity.post}
                  toggleUpdated={onRefresh}
                  variant="embedded"
                />
              </Styled.ActivityPost>
            )}
            {activity.comment && (
              <TopCommentPreview
                comment={activity.comment}
                onOpenThread={() =>
                  (activity.post?.publicId ?? activity.postPublicId) &&
                  onOpenPost(activity.post?.publicId ?? activity.postPublicId!)
                }
              />
            )}
          </Styled.ActivityItem>
        ))}
      </Styled.ActivityList>
    )}
    {!showAll && totalPublicationActivities > 2 && (
      <Styled.PostList>
        <Styled.LoadMore type="button" onClick={onShowAll}>
          Ver todas as interações
        </Styled.LoadMore>
      </Styled.PostList>
    )}
    {showAll && hasNextPage && (
      <Styled.PostList>
        <Styled.LoadMore
          type="button"
          disabled={isFetchingNextPage}
          onClick={onLoadMore}
        >
          {isFetchingNextPage ? 'Carregando...' : 'Carregar mais interações'}
        </Styled.LoadMore>
      </Styled.PostList>
    )}
  </>
);
