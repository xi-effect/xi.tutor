import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Materials, Payments, Classrooms, FirstLessonGuideBanner, Homework } from './components';
import { FirstSteps } from './components/FirstSteps/FirstSteps';
import { MobileTutorActionButton } from 'features.invites';
import { OnboardingPopup } from 'common.ui';
import { shouldShowFirstSteps, useCurrentUser } from 'common.services';
import { cn, useMediaQuery } from '@xipkg/utils';
import { NearestLessonCard, useStudentSchedule, useTutorSchedule } from 'modules.calendar';
import { MovingLessonModal } from 'features.lesson.move';
import { Lessons } from './components/Lessons/Lessons';
import {
  movingPropsFromLessonRow,
  scheduleItemToLessonRow,
} from './components/Lessons/scheduleHelpers';
import { NearestLessonCardSkeleton } from './components/Lessons/NearestLessonCardSkeleton';
import { FORCE_MAIN_LISTS_LOADING } from './forceListsLoading';

const NEAREST_LESSON_DAYS = 7;

const getNearestLessonRange = () => {
  const now = new Date();
  const before = new Date(now);
  before.setDate(before.getDate() + NEAREST_LESSON_DAYS);
  return {
    happensAfter: now.toISOString(),
    happensBefore: before.toISOString(),
  };
};

export const MainPage = () => {
  const { t } = useTranslation('main');
  const { data: user, isLoading: isUserLoading } = useCurrentUser();
  const isTutor = user?.default_layout === 'tutor';
  const [previewHidden, setPreviewHidden] = useState(false);
  const showFirstSteps =
    !previewHidden && !isUserLoading && shouldShowFirstSteps(user?.onboarding_stage);

  const isMobile = useMediaQuery('(max-width: 960px)');
  const [moveLessonOpen, setMoveLessonOpen] = useState(false);

  const range = useMemo(getNearestLessonRange, []);
  const tutorScheduleQuery = useTutorSchedule({
    ...range,
    enabled: isMobile && !isUserLoading && isTutor === true && !showFirstSteps,
  });
  const studentScheduleQuery = useStudentSchedule({
    ...range,
    enabled: isMobile && !isUserLoading && isTutor === false && !showFirstSteps,
  });
  const scheduleQuery = isTutor ? tutorScheduleQuery : studentScheduleQuery;

  const isNearestLoading = FORCE_MAIN_LISTS_LOADING || isUserLoading || scheduleQuery.isLoading;

  const nearestLesson = useMemo(() => {
    const items = scheduleQuery.data ?? [];
    const upcoming = items
      .filter((item) => item.cancelledAt == null)
      .filter((item) => new Date(item.endsAt).getTime() > Date.now())
      .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
    return upcoming[0] ? scheduleItemToLessonRow(upcoming[0]) : null;
  }, [scheduleQuery.data]);

  const steps = useMemo(
    () => [
      {
        element: '#sidebar',
        popover: {
          description: isTutor ? t('onboarding.sidebarTutor') : t('onboarding.sidebarStudent'),
        },
      },
      {
        element: '#userprofile',
        popover: {
          description: isTutor
            ? t('onboarding.userProfileTutor')
            : t('onboarding.userProfileStudent'),
        },
        side: 'bottom' as const,
        align: 'end' as const,
      },
      {
        element: '#classrooms-menu-item',
        popover: {
          description: isTutor
            ? t('onboarding.classroomsTutor')
            : t('onboarding.classroomsStudent'),
        },
      },
      {
        element: '#userprofile',
        popover: {
          description: isTutor ? '' : t('onboarding.inviteLinksStudent'),
        },
        side: 'bottom' as const,
        align: 'end' as const,
      },
      {
        element: '#invite-student-button',
        popover: {
          description: t('onboarding.inviteStudent'),
        },
        side: 'bottom' as const,
        align: 'end' as const,
      },
      {
        element: '#create-group-button',
        popover: {
          description: t('onboarding.createGroup'),
        },
        side: 'bottom' as const,
        align: 'end' as const,
      },
      {
        element: '#materials-menu-item',
        popover: {
          description: t('onboarding.materials'),
        },
        side: 'right' as const,
        align: 'start' as const,
      },
      {
        element: '#payments-menu-item',
        popover: {
          description: isTutor ? t('onboarding.paymentsTutor') : t('onboarding.paymentsStudent'),
        },
      },
      {
        element: '#create-invoice-button',
        popover: {
          description: t('onboarding.createInvoice'),
        },
        side: 'bottom' as const,
        align: 'end' as const,
      },
      {
        element: '#hints-button',
        popover: {
          description: isTutor ? t('onboarding.hintsTutor') : t('onboarding.hintsStudent'),
        },
        side: 'right' as const,
        align: 'end' as const,
      },
    ],
    [isTutor, t],
  );

  if (showFirstSteps && user) {
    return (
      <div className="bg-background-page h-full min-h-0 overflow-x-hidden overflow-y-auto">
        <FirstSteps
          userId={user.id}
          role={user.default_layout === 'tutor' ? 'tutor' : 'student'}
          localPreview={user.onboarding_stage !== 'training'}
          onLocalPreviewClose={() => setPreviewHidden(true)}
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        'bg-background-page flex flex-col',
        isMobile
          ? 'h-full min-h-0 overflow-y-auto overscroll-contain pt-5 pl-5'
          : 'h-full min-h-0 pt-5 pl-5',
      )}
    >
      <div className={cn('flex flex-col', !isMobile && 'min-h-0 flex-1')}>
        <div
          className={cn(
            'flex flex-col items-start gap-4',
            isMobile ? 'pb-20' : 'min-h-0 flex-1 gap-2 pb-0 sm:flex-row sm:gap-4',
          )}
        >
          {!isMobile && (
            <div className="flex shrink-0 flex-col lg:sticky lg:top-0 lg:z-10 lg:self-start">
              <Lessons />
            </div>
          )}
          {isMobile && isNearestLoading && <NearestLessonCardSkeleton />}
          {isMobile && !isNearestLoading && nearestLesson == null && (
            <div className="bg-background-surface mr-5 flex w-[calc(100%-1.25rem)] flex-col items-center gap-2 rounded-2xl px-4 py-8 text-center">
              <p className="text-l-base text-text-primary font-semibold">
                {t('nearestLessons.emptyTitle')}
              </p>
              <p className="text-s-base text-text-secondary">
                {t('nearestLessons.emptyDescription', { days: NEAREST_LESSON_DAYS })}
              </p>
            </div>
          )}
          {isMobile && !isNearestLoading && nearestLesson != null && (
            <>
              <NearestLessonCard
                lesson={nearestLesson}
                onReschedule={isTutor ? () => setMoveLessonOpen(true) : undefined}
              />
              {isTutor ? (
                <MovingLessonModal
                  open={moveLessonOpen}
                  onOpenChange={setMoveLessonOpen}
                  {...movingPropsFromLessonRow(nearestLesson)}
                />
              ) : null}
            </>
          )}
          <div
            className={cn(
              'flex w-full min-w-0 flex-col gap-5 self-stretch',
              !isMobile &&
                'min-h-0 flex-1 overscroll-contain pr-3 pb-6 sm:overflow-y-auto sm:pb-10',
            )}
          >
            {!isMobile && isTutor && <FirstLessonGuideBanner />}
            <Classrooms />
            <Payments />
            <Homework />
            {isTutor && <Materials />}
          </div>
        </div>
      </div>
      <MobileTutorActionButton variant="main" />
      <OnboardingPopup steps={steps} disabled={false} />
    </div>
  );
};
