/* eslint-disable @typescript-eslint/ban-ts-comment */
import { useMemo } from 'react';
import { useParams, useRouter } from '@tanstack/react-router';
import { useCurrentUser } from 'common.services';
import { Button } from '@xipkg/button';
import { ArrowLeft } from '@xipkg/icons';
import { useTranslation } from 'react-i18next';
import { useCollaborators, useYjsContext, NoteActivitiesMenu } from 'modules.editor';
import { CollaboratorAvatars } from './CollaboratorAvatars';
import { UndoRedo } from './UndoRedo';
import { getAvatarUrlByUserId } from '../utils';
import { CommentsFeedButton } from '../../../modules.editor/src/comments';

export const Header = () => {
  const { classroomId } = useParams({ strict: false });
  const { collaborators } = useCollaborators();
  const { isReadOnly } = useYjsContext();
  const router = useRouter();
  const { data: user } = useCurrentUser();
  const { t } = useTranslation('notes');

  const handleBack = () => {
    if (classroomId) {
      router.navigate({ to: '/classrooms/$classroomId', params: { classroomId } });
    } else {
      router.navigate({
        to: '/materials',
        // @ts-ignore
        search: { tab: 'notes' },
      });
    }
  };

  const collaboratorsWithAvatars = useMemo(
    () =>
      collaborators.map((collaborator) => ({
        ...collaborator,
        avatarUrl: getAvatarUrlByUserId(collaborator.id),
        initial: collaborator.userName.charAt(0).toUpperCase(),
      })),
    [collaborators],
  );

  return (
    <header className="pointer-events-none sticky top-0 z-20 -mb-14 flex h-14 w-full shrink-0 items-center justify-between gap-2 bg-transparent px-2 sm:px-5">
      <Button
        type="button"
        variant="none"
        size="icon"
        className="border-border-default bg-background-surface pointer-events-auto size-10 rounded-xl border shadow-sm"
        onClick={handleBack}
        aria-label={t('back')}
      >
        <ArrowLeft className="fill-icon-primary size-5" />
      </Button>

      <div className="border-border-default bg-background-surface pointer-events-auto flex items-center gap-2 rounded-xl border px-2 py-1 shadow-sm">
        {!isReadOnly ? <UndoRedo /> : null}
        <CommentsFeedButton />
        <CollaboratorAvatars collaborators={collaboratorsWithAvatars} currentUserId={user.id} />
        <NoteActivitiesMenu />
      </div>
    </header>
  );
};
