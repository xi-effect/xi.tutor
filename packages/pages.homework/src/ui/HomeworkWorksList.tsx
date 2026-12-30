import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@xipkg/button';
import { useAppTimeZone } from 'common.ui';
import { buildAssignmentView } from '../model';
import { canViewAttempt, latestStudentAttempt } from '../review';
import type { HomeworkItem, StudentWorkStatus } from '../types';
import { formatSubmittedAt } from '../utils/formatDate';
import { HomeworkFilterBar } from './HomeworkFilterBar';
import { WorkStatusBadge } from './labels';
import { StudentAvatar } from './StudentAvatar';

const STATUS_ORDER: StudentWorkStatus[] = [
  'pending_review',
  'needs_revision',
  'reviewed',
  'in_progress',
  'not_started',
];

export function HomeworkWorksList({
  item,
  onOpen,
}: {
  item: HomeworkItem;
  onOpen: (attemptId: string) => void;
}) {
  const { t } = useTranslation('homework');
  useAppTimeZone();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<StudentWorkStatus | 'all'>('all');
  const view = buildAssignmentView(item);
  const rows = useMemo(() => {
    const list = view.groups.flatMap((group) =>
      group.students.map((student) => {
        const attempt = latestStudentAttempt(item, student.studentId, group.classroom.id);
        return { student, attempt };
      }),
    );
    return list
      .filter(({ student }) => {
        if (status !== 'all' && student.status !== status) return false;
        return student.studentName
          .toLocaleLowerCase('ru')
          .includes(query.trim().toLocaleLowerCase('ru'));
      })
      .sort((left, right) => {
        const rank = (value: StudentWorkStatus) => STATUS_ORDER.indexOf(value);
        return rank(left.student.status) - rank(right.student.status);
      });
  }, [item, query, status, view.groups]);

  return (
    <div className="flex flex-col gap-4">
      <HomeworkFilterBar
        query={query}
        onQueryChange={setQuery}
        placeholder={t('review.search')}
        afterSearch={
          <div className="flex flex-wrap gap-1.5">
            {(['all', ...STATUS_ORDER] as const).map((value) => (
              <button
                key={value}
                type="button"
                className={`rounded-full border px-3 py-1 text-xs font-medium ${
                  status === value
                    ? 'border-border-focus bg-status-info-background text-text-primary'
                    : 'border-border-control bg-background-surface text-text-secondary'
                }`}
                onClick={() => setStatus(value)}
              >
                {value === 'all' ? t('review.all') : t(`studentStatus.${value}`)}
              </button>
            ))}
          </div>
        }
      />

      {rows.length === 0 ? (
        <p className="text-text-secondary text-sm">{t('review.empty')}</p>
      ) : (
        <div className="border-border-default overflow-hidden rounded-2xl border">
          <table className="w-full text-left text-sm">
            <thead className="bg-background-subtle text-text-secondary">
              <tr>
                <th className="px-4 py-3 font-medium">{t('review.student')}</th>
                <th className="px-4 py-3 font-medium">{t('review.status')}</th>
                <th className="px-4 py-3 font-medium">{t('review.submitted')}</th>
                <th className="px-4 py-3 font-medium">{t('review.result')}</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {rows.map(({ student, attempt }) => {
                const openable = canViewAttempt(attempt);
                return (
                  <tr
                    key={`${student.classroom.id}-${student.studentId}`}
                    className="border-border-default hover:bg-background-subtle border-t"
                  >
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        className="flex items-center gap-2 text-left"
                        disabled={!openable}
                        onClick={() => attempt && onOpen(attempt.id)}
                      >
                        <StudentAvatar name={student.studentName} />
                        <span className="text-text-primary font-medium">{student.studentName}</span>
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <WorkStatusBadge status={student.status} flags={student.flags} />
                    </td>
                    <td className="text-text-secondary px-4 py-3">
                      {student.submittedAt ? formatSubmittedAt(student.submittedAt) : '—'}
                    </td>
                    <td className="text-text-secondary px-4 py-3">—</td>
                    <td className="px-4 py-3 text-right">
                      {student.status === 'pending_review' && attempt ? (
                        <Button size="s" onClick={() => onOpen(attempt.id)}>
                          {t('actions.check')}
                        </Button>
                      ) : openable && attempt ? (
                        <Button size="s" variant="none" onClick={() => onOpen(attempt.id)}>
                          {t('review.open')}
                        </Button>
                      ) : (
                        <span className="text-text-secondary text-xs">
                          {t('review.unavailable')}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
