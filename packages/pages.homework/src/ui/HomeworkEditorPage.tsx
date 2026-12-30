import { Assign } from './Assign';
import { toast } from 'sonner';
import { useMemo, useRef, useState } from 'react';
import { useBlocker, useNavigate, useParams, useSearch } from '@tanstack/react-router';
import { ConfirmDialog, NotFoundPage } from 'common.ui';
import { useCurrentUser } from 'common.services';
import { HomeworkEditor, type HomeworkEditorReview } from 'modules.homework';
import { Textarea } from '@xipkg/textarea';
import { useTranslation } from 'react-i18next';
import { useHomeworkLibrary } from '../hooks/useHomeworkLibrary';
import { buildAssignmentView, isReviewableAttempt, studentWorkStatus } from '../model';
import {
  assignedStudentCount,
  autoResult,
  canGradeAttempt,
  canViewAttempt,
  latestStudentAttempt,
  pendingManualQuestions,
  reviewProgress,
  threadsFromAttempt,
  verdictOf,
} from '../review';
import type { HomeworkAttempt, HomeworkCommentThread, HomeworkVerdict } from '../types';
import { formatSubmittedAt } from '../utils/formatDate';
import { HomeworkWorksList } from './HomeworkWorksList';

export const HomeworkEditorPage = () => {
  const { homeworkId } = useParams({ strict: false });
  const rawSearch = useSearch({ strict: false }) as {
    classroomId?: string;
    classroomName?: string;
    classroomKind?: 'individual' | 'group';
    fromClassroom?: string;
    mode?: string;
    attempt?: string;
  };
  const readSearch = (value?: string) => value?.replace(/^"|"$/g, '');
  const search = {
    classroomId: readSearch(rawSearch.classroomId),
    classroomName: readSearch(rawSearch.classroomName),
    classroomKind: readSearch(rawSearch.classroomKind) as 'individual' | 'group' | undefined,
    fromClassroom: readSearch(rawSearch.fromClassroom),
    mode: readSearch(rawSearch.mode),
    attempt: readSearch(rawSearch.attempt),
  };
  const navigate = useNavigate();
  const { t } = useTranslation('homework');
  const { data: user } = useCurrentUser();
  const [assign, setAssign] = useState(false);
  const [returnOpen, setReturnOpen] = useState(false);
  const [returnComment, setReturnComment] = useState('');
  const [lastAttemptId, setLastAttemptId] = useState<string | undefined>(search.attempt);
  const { items, saveDraft, copyDraft, createAssignment, change } = useHomeworkLibrary();
  const leaveRef = useRef<() => Promise<boolean>>(null);
  useBlocker({ shouldBlockFn: () => leaveRef.current?.() ?? false, enableBeforeUnload: false });
  const item = items.find((entry) => entry.id === homeworkId);
  const isTutor = user?.default_layout === 'tutor';

  const reviewSearch =
    search.mode === 'review' || search.mode === 'works' || Boolean(search.attempt);
  const assignedCount = item ? assignedStudentCount(item) : 0;
  const view = item ? buildAssignmentView(item) : null;
  const authorName =
    (user as { display_name?: string | null } | undefined)?.display_name?.trim() || t('title');

  const openReview = (attemptId?: string, mode: 'review' | 'works' = 'review') => {
    if (attemptId) setLastAttemptId(attemptId);
    void navigate({
      to: '/homework/$homeworkId',
      params: { homeworkId: homeworkId ?? '' },
      search: {
        ...(search.classroomId ? { classroomId: search.classroomId } : {}),
        ...(search.classroomName ? { classroomName: search.classroomName } : {}),
        ...(search.classroomKind ? { classroomKind: search.classroomKind } : {}),
        ...(search.fromClassroom ? { fromClassroom: search.fromClassroom } : {}),
        mode,
        ...(attemptId ? { attempt: attemptId } : lastAttemptId ? { attempt: lastAttemptId } : {}),
      },
    });
  };

  const persistAttempt = (attemptId: string, patch: Partial<HomeworkAttempt>) => {
    if (!item) return;
    change(item.id, (fresh) => ({
      attempts: fresh.attempts.map((attempt) =>
        attempt.id === attemptId ? { ...attempt, ...patch } : attempt,
      ),
    }));
  };

  const selectedAttemptId = search.attempt || lastAttemptId;
  const reviewAttempt = useMemo(() => {
    if (!item || !reviewSearch) return null;
    if (selectedAttemptId) {
      return item.attempts.find((attempt) => attempt.id === selectedAttemptId) ?? null;
    }
    if (assignedCount === 1) {
      const studentId = item.targets.flatMap((target) => target.studentIds)[0];
      return studentId ? latestStudentAttempt(item, studentId) : null;
    }
    return null;
  }, [assignedCount, item, reviewSearch, selectedAttemptId]);

  if (!isTutor || !item) {
    return <NotFoundPage withLogo={false} />;
  }

  const tab = item.archived ? 'archive' : item.kind === 'template' ? 'templates' : 'all';

  const goBack = () => {
    if (search.fromClassroom && search.classroomId) {
      void navigate({
        to: '/classrooms/$classroomId',
        params: { classroomId: search.classroomId },
        search: { tab: 'homework' },
      });
      return;
    }
    void navigate({ to: '/homework', search: { tab } });
  };

  if (reviewSearch) {
    const worksView =
      search.mode === 'works' ||
      (!reviewAttempt && assignedCount > 1) ||
      !canViewAttempt(reviewAttempt);
    const student = reviewAttempt
      ? item.students.find((entry) => entry.id === reviewAttempt.studentId)
      : null;
    const status = reviewAttempt ? studentWorkStatus(reviewAttempt) : 'not_started';
    const progress = reviewAttempt ? reviewProgress(item, reviewAttempt) : { checked: 0, total: 0 };
    const canGrade = canGradeAttempt(reviewAttempt);
    const works =
      view?.groups.flatMap((group) =>
        group.students.flatMap((row) => {
          const attempt = latestStudentAttempt(item, row.studentId, group.classroom.id);
          if (!attempt || !canViewAttempt(attempt)) return [];
          return [
            {
              id: attempt.id,
              name: row.studentName,
              statusLabel: t(`studentStatus.${row.status}`),
              current: attempt.id === reviewAttempt?.id,
            },
          ];
        }),
      ) ?? [];
    const nextPending = item.attempts.find(
      (attempt) => attempt.id !== reviewAttempt?.id && isReviewableAttempt(attempt),
    );
    const attemptNumber = reviewAttempt
      ? item.attempts
          .filter(
            (attempt) =>
              attempt.studentId === reviewAttempt.studentId &&
              attempt.classroomId === reviewAttempt.classroomId,
          )
          .sort((left, right) => left.startedAt.localeCompare(right.startedAt))
          .findIndex((attempt) => attempt.id === reviewAttempt.id) + 1
      : 1;
    const threads = reviewAttempt ? threadsFromAttempt(reviewAttempt) : [];

    const addComment = (input: {
      questionId: string;
      text: string;
      quote?: string;
      start?: number;
      end?: number;
      threadId?: string;
    }) => {
      if (!reviewAttempt) return;
      const current = threadsFromAttempt(reviewAttempt);
      const message = {
        id: crypto.randomUUID(),
        text: input.text,
        authorName,
        createdAt: new Date().toISOString(),
      };
      let next: HomeworkCommentThread[];
      if (input.threadId) {
        next = current.map((thread) =>
          thread.id === input.threadId
            ? { ...thread, messages: [...thread.messages, message] }
            : thread,
        );
      } else {
        next = [
          ...current,
          {
            id: crypto.randomUUID(),
            questionId: input.questionId,
            quote: input.quote,
            start: input.start,
            end: input.end,
            messages: [message],
          },
        ];
      }
      persistAttempt(reviewAttempt.id, { commentThreads: next });
    };

    const review: HomeworkEditorReview = {
      view: worksView ? 'works' : 'review',
      studentName: student?.name ?? reviewAttempt?.studentId ?? '',
      statusLabel: reviewAttempt ? t(`studentStatus.${status}`) : '',
      submittedLabel: reviewAttempt?.submittedAt
        ? t('widget.submitted', { date: formatSubmittedAt(reviewAttempt.submittedAt) })
        : null,
      attemptLabel: attemptNumber > 1 ? t('flow.attempt', { n: attemptNumber }) : null,
      progressLabel:
        progress.total > 0
          ? t('review.progress', { checked: progress.checked, total: progress.total })
          : reviewAttempt
            ? t(`studentStatus.${status}`)
            : '',
      values: reviewAttempt?.values ?? {},
      questions: Object.fromEntries(
        item.content.questions.map((question) => [
          question.id,
          {
            auto: reviewAttempt ? autoResult(question, reviewAttempt.values?.[question.id]) : null,
            verdict: reviewAttempt ? verdictOf(reviewAttempt, question.id) : undefined,
            score: reviewAttempt?.scores?.[question.id],
            maxScore: question.maxScore,
            threads: threads.filter((thread) => thread.questionId === question.id),
          },
        ]),
      ),
      overallComment: reviewAttempt?.comment ?? '',
      canGrade,
      reviewed: Boolean(reviewAttempt?.reviewedAt),
      scoring: Boolean(item.content.scoring),
      authorName,
      works,
      worksPanel: (
        <HomeworkWorksList item={item} onOpen={(attemptId) => openReview(attemptId, 'review')} />
      ),
      onViewChange: (next) => {
        if (next === 'works') {
          openReview(reviewAttempt?.id, 'works');
          return;
        }
        if (reviewAttempt && canViewAttempt(reviewAttempt)) {
          openReview(reviewAttempt.id, 'review');
          return;
        }
        toast.error(t('review.pickWork'));
      },
      onVerdict: (questionId, verdict: HomeworkVerdict, score) => {
        if (!reviewAttempt) return;
        persistAttempt(reviewAttempt.id, {
          grades: { ...reviewAttempt.grades, [questionId]: verdict },
          scores:
            score == null ? reviewAttempt.scores : { ...reviewAttempt.scores, [questionId]: score },
          decisions: {
            ...reviewAttempt.decisions,
            [questionId]: verdict !== 'incorrect',
          },
        });
      },
      onAddComment: addComment,
      onOverallComment: (comment) => {
        if (reviewAttempt) persistAttempt(reviewAttempt.id, { comment });
      },
      onFinish: () => {
        if (!reviewAttempt) return;
        const pending = pendingManualQuestions(item, reviewAttempt);
        if (pending.length) {
          toast.error(t('review.pending'));
          document
            .querySelector(`[data-question-id="${pending[0].id}"]`)
            ?.scrollIntoView?.({ block: 'center' });
          return;
        }
        persistAttempt(reviewAttempt.id, {
          reviewedAt: new Date().toISOString(),
          manualReviewCount: 0,
        });
        toast.success(t('review.finished'));
      },
      onReturn: () => {
        setReturnComment(reviewAttempt?.comment ?? '');
        setReturnOpen(true);
      },
      onSwitchWork: (attemptId) => openReview(attemptId, 'review'),
      nextLabel: t('review.next'),
      onNext: !canGrade && nextPending ? () => openReview(nextPending.id, 'review') : undefined,
    };

    return (
      <div className="h-full min-h-0">
        <HomeworkEditor
          key={item.id}
          locked
          archived={item.archived}
          review={review}
          initial={{
            title: item.title,
            description: item.description,
            content: item.content,
          }}
          fallbackTitle={t('draftTitle')}
          onSave={() => undefined}
          onCopy={() => undefined}
          onBack={goBack}
        />
        <ConfirmDialog
          open={returnOpen}
          onOpenChange={setReturnOpen}
          title={t('review.returnTitle')}
          description={
            <div className="flex flex-col gap-3">
              <p className="m-0">{t('review.returnDescription')}</p>
              <Textarea
                rows={3}
                value={returnComment}
                placeholder={t('review.returnComment')}
                onChange={(event) => setReturnComment(event.target.value)}
              />
            </div>
          }
          confirmLabel={t('review.returnConfirm')}
          cancelLabel={t('delete.cancel')}
          confirmVariant="primary"
          onConfirm={() => {
            if (!reviewAttempt) return;
            persistAttempt(reviewAttempt.id, {
              returnedAt: new Date().toISOString(),
              reviewedAt: null,
              editingLocked: false,
              comment: returnComment.trim() || reviewAttempt.comment,
            });
            setReturnOpen(false);
            toast.success(t('review.returnedToast'));
            if (assignedCount > 1) openReview(reviewAttempt.id, 'works');
            else goBack();
          }}
        />
      </div>
    );
  }

  return (
    <div className="h-full min-h-0">
      <HomeworkEditor
        key={item.id}
        leaveRef={leaveRef}
        locked={item.archived || item.attempts.length > 0}
        archived={item.archived}
        template={item.kind === 'template'}
        creating={
          (!item.title.trim() || item.title === t('draftTitle')) &&
          !item.content.questions.length &&
          !item.description &&
          item.kind === 'assignment'
        }
        onPrimary={(draft) => {
          if (item.kind === 'assignment') {
            setAssign(true);
            return;
          }
          try {
            const id = createAssignment(draft.title, draft.description, draft);
            void navigate({ to: '/homework/$homeworkId', params: { homeworkId: id } });
          } catch {
            toast.error(t('flow.saveError'));
          }
        }}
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
        onBack={goBack}
      />
      {assign && (
        <Assign
          item={item}
          change={change}
          close={() => setAssign(false)}
          edit={() => setAssign(false)}
          initialClassroomId={search.classroomId}
          presetClassroom={
            search.classroomId
              ? {
                  id: search.classroomId,
                  name: search.classroomName || search.classroomId,
                  kind: search.classroomKind === 'group' ? 'group' : 'individual',
                  memberIds: [],
                }
              : undefined
          }
        />
      )}
    </div>
  );
};
