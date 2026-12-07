export {
  CalendarModule,
  CalendarScheduleProvider,
  useCalendarSchedule,
  CalendarWeekNav,
  ScheduleDateCarousel,
  DayLessonRow,
  DayLessonFeed,
  DayLessonsPanel,
  ScheduleFreeSlot,
  NearestLessonCard,
  ScheduleKanban,
  ScheduleMobileView,
} from './src/ui';
export type { CalendarWeekNavProps } from './src/ui';
export type { ScheduleLessonRow, ICalendarEvent } from './src/ui/types';
export type { ChangeLessonFormData } from 'features.lesson.change';
export type { DominantVisibleMonthInfo } from './src/ui';
export type { NearestLessonCardProps } from './src/ui/components/NearestLessonCard';
export {
  useCalendar,
  useKanbanColumns,
  useIsMobile,
  useCancelLessonModal,
  useChangeLessonModal,
  useLessonEditMetadata,
  useLessonInfoModal,
  useSaveLessonMetadata,
  useScheduleViewMode,
  type ScheduleViewMode,
  SCHEDULE_VIEW_MODE_STORAGE_KEY,
} from './src/hooks';
export { COLUMN_MIN_WIDTH, KANBAN_SCROLL_INNER_PADDING_END_PX } from './src/hooks/useKanbanColumns';
export {
  useSetEvents,
  useSetEventsLoading,
  useAddEvent,
  useCalendarEvents,
  useEventsLoading,
} from './src/store/eventsStore';
export type { UseLessonInfoModalOptions } from './src/hooks/useLessonInfoModal';
export type { UseChangeLessonModalOptions } from './src/hooks/useChangeLessonModal';
export type { LessonMetadataSaveTarget } from './src/hooks/useSaveLessonMetadata';
export type {
  LessonEditMetadata,
  UseLessonEditMetadataParams,
} from './src/hooks/useLessonEditMetadata';
export { calendarEn, calendarRu } from './src/locales';
export {
  useLessonClassroomPresentation,
  type LessonClassroomPresentationT,
} from './src/hooks/useLessonClassroomPresentation';
export { getScheduleLessonEndAt } from './src/utils/getScheduleLessonEndAt';
export { getScheduleLessonStartAt } from './src/utils/getScheduleLessonStartAt';
export { getCalendarDayQueryRange, lessonStartsOnDay } from './src/utils/getCalendarDayQueryRange';
export { mapScheduleItemToLessonRow } from './src/utils/mapScheduleItemToLessonRow';
export { getScheduleItemRowKey } from './src/utils/getScheduleItemRowKey';
export {
  bitmaskUtcToLocal,
  bitmaskLocalToUtc,
  bitmaskToWeekdays,
  weekdaysToBitmask,
} from './src/utils/bitmaskTimezone';
export { toLocalISOString } from './src/utils/dateTimezone';
export {
  FULL_WEEK_BITMASK,
  getActivePeriodDays,
  getRepeatUntil,
  buildRepetitionModeInput,
} from './src/utils/repetitionModePayload';
export { resolveSchedulerStartsAt } from './src/utils/resolveSchedulerStartsAt';
export { findNearestLessonIndex } from './src/utils/findNearestLessonIndex';
export {
  interleaveWithFreeTimeGaps,
  interleaveLessonRowsWithFreeTimeGaps,
} from './src/utils/interleaveWithFreeTimeGaps';
export type { TimedFeedItem } from './src/utils/interleaveWithFreeTimeGaps';
export { useScheduleLessonRowsForDay } from './src/hooks/useScheduleLessonRowsForDay';
export {
  mapScheduleItemToCalendarEvent,
  mapScheduleItemsToCalendarEvents,
  getScheduleQueryRange,
} from './src/utils/scheduleMapping';
export { StartLessonButton, type StartLessonButtonProps } from 'features.lesson.start';
export {
  mapEventInstanceToScheduleItem,
  mapScheduleResponseToScheduleItems,
  buildOccurrenceCancellationParams,
  getTutorClassroomSchedule,
  getStudentClassroomSchedule,
  getTutorSchedule,
  getStudentSchedule,
  createClassroomEvent,
  updateClassroomEvent,
  deleteClassroomEvent,
  cancelEventInstance,
  uncancelEventInstance,
  cancelRepeatedVirtualInstance,
  cancelRepeatingEventAfterTimestamp,
  getTutorEventInstanceDetails,
  getStudentEventInstanceDetails,
  getTutorRepeatedEventInstanceDetails,
  getStudentRepeatedEventInstanceDetails,
  rescheduleRepeatedVirtualInstance,
  rescheduleSoleEventInstance,
  schedulerQueryKeys,
  useTutorClassroomSchedule,
  useStudentClassroomSchedule,
  useTutorSchedule,
  useStudentSchedule,
  useTutorEventInstanceDetails,
  useStudentEventInstanceDetails,
  useTutorRepeatedEventInstanceDetails,
  useStudentRepeatedEventInstanceDetails,
  useRescheduleRepeatedVirtualInstance,
  useRescheduleSoleEventInstance,
  createLastRepetitionMode,
  useCreateLastRepetitionMode,
  useCreateClassroomEvent,
  useUpdateClassroomEvent,
  useUpdateRepeatedEventInstanceMetadata,
  useDeleteClassroomEvent,
  useCancelEventInstance,
  useUncancelEventInstance,
  useCancelRepeatedVirtualInstance,
  useCancelRepeatingEventAfterTimestamp,
} from 'common.services';
export type {
  SchedulerEvent,
  SingleEvent,
  RepeatingEvent,
  RepetitionMode,
  EventInstance,
  SoleEventInstance,
  PersistedRepeatedEventInstance,
  VirtualRepeatedEventInstance,
  ScheduleItem,
  GetClassroomScheduleParams,
  GetGlobalScheduleParams,
  UseClassroomScheduleParams,
  UseGlobalScheduleParams,
  CreateClassroomEventParams,
  UpdateClassroomEventParams,
  UpdateRepeatedEventInstanceMetadataParams,
  DeleteClassroomEventParams,
  CancelEventInstanceParams,
  UncancelEventInstanceParams,
  CancelRepeatedVirtualInstanceParams,
  CancelRepeatingEventAfterTimestampParams,
  RescheduleRepeatedVirtualInstanceParams,
  RescheduleSoleEventInstanceParams,
  CreateLastRepetitionModeParams,
  GetEventInstanceDetailsParams,
  GetRepeatedEventInstanceDetailsParams,
  UseEventInstanceDetailsParams,
  UseRepeatedEventInstanceDetailsParams,
  OccurrenceCancelApiTarget,
  DetailedEventInstanceDto,
  SoleEventInstanceDetailedDto,
  PersistedRepeatedEventInstanceDetailedDto,
  VirtualRepeatedEventInstanceDetailedDto,
  CancelRepeatingEventAfterTimestampInputDto,
  CreateClassroomEventResponseDto,
  CreateSingleEventResponseDto,
  CreateRepeatingEventResponseDto,
} from 'common.services';
export type {
  SchedulerEventDto,
  SoleEventInstanceInputDto,
  SingleEventInputDto,
  RepeatingEventInputDto,
  CreateClassroomEventRequestDto,
  UpdateClassroomEventRequestDto,
  DailyRepetitionModeInputDto,
  WeeklyRepetitionModeInputDto,
  RepetitionModeInputDto,
  DailyRepetitionModeDto,
  WeeklyRepetitionModeDto,
  RepetitionModeDto,
  SoleEventInstanceDto,
  PersistedRepeatedEventInstanceDto,
  VirtualRepeatedEventInstanceDto,
  EventInstanceDto,
  EventInstanceTimeSlotInputDto,
} from 'common.api';
