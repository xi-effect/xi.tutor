/* eslint-disable @typescript-eslint/ban-ts-comment */
import { useRef } from 'react';
import { useBlocker, useNavigate, useParams } from '@tanstack/react-router';
import { NotFoundPage } from 'common.ui';
import { useCurrentUser } from 'common.services';
import { HomeworkEditor } from 'modules.homework';
import { useTranslation } from 'react-i18next';
import { useHomeworkLibrary } from '../hooks/useHomeworkLibrary';

export const HomeworkEditorPage = () => {
  const { homeworkId } = useParams({ strict: false });
  const navigate = useNavigate();
  const { t } = useTranslation('homework');
  const { data: user } = useCurrentUser();
  const { items, saveDraft, copyDraft } = useHomeworkLibrary();
  const leaveRef = useRef<() => Promise<boolean>>(null);
  useBlocker({ shouldBlockFn: () => leaveRef.current?.() ?? false, enableBeforeUnload: false });
  const item = items.find((entry) => entry.id === homeworkId);
  const isTutor = user?.default_layout === 'tutor';

  if (!isTutor || !item) {
    return <NotFoundPage withLogo={false} />;
  }

  const tab = item.archived ? 'archive' : item.kind === 'template' ? 'templates' : 'all';

  return (
    <HomeworkEditor
      key={item.id}
      leaveRef={leaveRef}
      locked={item.attempts.length > 0}
      onCopy={(draft) => {
        const id = copyDraft(draft);
        void navigate({
          to: '/homework/$homeworkId',
          params: { homeworkId: id },
          ignoreBlocker: true,
        });
      }}
      initial={{
        title: item.title,
        description: item.description,
        content: item.content,
      }}
      fallbackTitle={t('draftTitle')}
      onSave={(draft) => saveDraft(item.id, draft)}
      onBack={() => {
        // @ts-ignore
        navigate({ to: '/homework', search: { tab } });
      }}
    />
  );
};
