import type { PRODUCT_ANALYTICS_EVENTS } from './events';
import type {
  ActivationHelpReason,
  ActivationHelpScreen,
  ProductAnalyticsFeedbackEligibility,
  ProductAnalyticsFeedbackPromptSource,
  ProductAnalyticsFeedbackScore,
  ProductAnalyticsFeedbackSupportSource,
  ProductAnalyticsFeedbackType,
  ProductAnalyticsFeedbackUsageDurationBucket,
  CallFailureReason,
  CommonActivationProperties,
  EmailConfirmationFailureReason,
  EmailConfirmationSource,
  HttpStatusGroup,
  InviteAnalyticsSource,
  InviteAcceptFailureReason,
  InviteFailureReason,
  InviteFunnelStep,
  InviteFunnelTrack,
  LessonCreateFailureReason,
  LessonDurationThreshold,
  LessonFinishReason,
  LessonRecordingFailureReason,
  DesktopRemoteControlAction,
  DesktopRemoteControlSurface,
  DesktopRemoteControlEndReason,
  DesktopRemoteControlBlocker,
  DesktopCallWindowAction,
  DesktopCallWindowSource,
  DesktopScreenShareAction,
  DesktopScreenShareKind,
  DesktopScreenShareSurface,
  DesktopAnnotationAction,
  DesktopAnnotationTool,
  DesktopAppAction,
  DesktopAnalyticsShell,
  MediaType,
  OnboardingSkipReason,
  OnboardingStepFailReason,
  OnboardingStepName,
  PermissionFailureReason,
  ProductAnalyticsActorRole,
  ProductAnalyticsBoardTrigger,
  MathBankAnalyticsSource,
  MathBankFavoriteAction,
  TaskReportCommentLengthBucket,
  TaskReportFailureReason,
  ProductLimitBlockedOn,
  ProductLimitFileCategory,
  ProductLimitObjectKind,
  ProductLimitSizeBucket,
  ProductLimitSource,
  ProductLimitType,
  FileUploadFileCategory,
  FileUploadRejectReason,
  FileUploadSizeBucket,
  FileUploadSource,
  FileUploadSurface,
  LimitExceededBy,
  ProductAnalyticsDurationBucket,
  ProductAnalyticsInviteKind,
  ProductAnalyticsLessonType,
  ProductAnalyticsRole,
  ProductAnalyticsSource,
  SignupEntryPoint,
  SignupFailureReason,
  SignupValidationFailedField,
  SignupValidationFailureReason,
  SigninAnalyticsSource,
  SigninFailureReason,
  SubscriptionActivationType,
  SubscriptionAnalyticsSource,
  SubscriptionBillingPeriod,
  SubscriptionCheckoutFailureReason,
  SubscriptionDowngradeReason,
  SubscriptionPaymentReturnResult,
  SubscriptionPaywallLimitType,
  SubscriptionPromoFailureReason,
  SubscriptionRenewalFailureReason,
} from './types';

type BaseProps = CommonActivationProperties;

/** Дополнительные поля воронки. `billing_period` сохраняется для уже построенных отчётов. */
type SubscriptionOfferEventProps = {
  period_days?: number;
  api_period?: string;
  amount_rub?: number;
  discount_rub?: number;
  promo_active?: boolean;
  should_auto_renew?: boolean;
};

type EventName = (typeof PRODUCT_ANALYTICS_EVENTS)[keyof typeof PRODUCT_ANALYTICS_EVENTS];

/**
 * Общие свойства для новой формы приглашений (см. ТЗ п.11). `invite_tracking_id` —
 * хеш токена приглашения (SHA-256), позволяющий связать события репетитора и ученика
 * без передачи сырого токена в Umami (см. `inviteTracking.ts`).
 */
type InviteFlowV2Props = BaseProps & {
  invite_flow_version: 2;
  invite_tracking_id?: string;
  has_invite?: boolean;
  invite_progress_track?: InviteFunnelTrack;
  invite_progress_step?: InviteFunnelStep;
  invite_progress_current?: number;
  invite_progress_total?: number;
};

type InviteFunnelProps = {
  has_invite?: boolean;
  invite_progress_track?: InviteFunnelTrack;
  invite_progress_step?: InviteFunnelStep;
  invite_progress_current?: number;
  invite_progress_total?: number;
};

export type ProductAnalyticsEventMap = {
  auth_signup_viewed: BaseProps & {
    entry_point: SignupEntryPoint;
    has_invite?: boolean;
    invite_tracking_id?: string;
    invite_progress_track?: InviteFunnelTrack;
    invite_progress_step?: InviteFunnelStep;
    invite_progress_current?: number;
    invite_progress_total?: number;
  };
  auth_signup_submit: BaseProps &
    InviteFunnelProps & {
      attempt_id: string;
      entry_point: string;
      attempt_number?: number;
      invite_tracking_id?: string;
    };
  auth_signup_validation_failed: BaseProps &
    InviteFunnelProps & {
      failed_fields: SignupValidationFailedField[];
      /** @deprecated используйте failed_fields */
      reason?: SignupValidationFailureReason;
      /** @deprecated используйте failed_fields */
      field?: 'name' | 'email' | 'password' | 'terms' | 'multiple';
      entry_point?: string;
      invite_tracking_id?: string;
    };
  auth_signup_succeeded: BaseProps &
    InviteFunnelProps & {
      attempt_id: string;
      entry_point: string;
      duration_ms: number;
      confirmation_required: boolean;
      attempt_number?: number;
      invite_tracking_id?: string;
    };
  auth_signup_failed: BaseProps &
    InviteFunnelProps & {
      attempt_id: string;
      reason: SignupFailureReason;
      duration_ms: number;
      http_status_group: HttpStatusGroup;
      entry_point?: string;
      attempt_number?: number;
      invite_tracking_id?: string;
    };
  auth_signin_submit: BaseProps &
    InviteFunnelProps & {
      source: SigninAnalyticsSource;
      invite_tracking_id?: string;
    };
  auth_signin_failed: BaseProps &
    InviteFunnelProps & {
      reason: SigninFailureReason;
      source: SigninAnalyticsSource;
      invite_tracking_id?: string;
    };
  auth_signin_succeeded: BaseProps &
    InviteFunnelProps & {
      source: SigninAnalyticsSource;
      invite_tracking_id?: string;
    };
  auth_first_authenticated_session: BaseProps & {
    user_role: 'tutor' | 'student' | 'unknown';
    source: 'signup' | 'login' | 'invite';
  };

  email_confirmation_viewed: BaseProps &
    InviteFunnelProps & {
      source?: EmailConfirmationSource;
      onboarding_stage?: string;
    };
  email_confirmation_resend_submit: BaseProps & {
    attempt_id: string;
    attempt_number?: number;
    source?: EmailConfirmationSource;
  };
  email_confirmation_resend_succeeded: BaseProps & {
    attempt_id: string;
    duration_ms: number;
    attempt_number?: number;
    source?: EmailConfirmationSource;
  };
  email_confirmation_resend_failed: BaseProps & {
    attempt_id: string;
    reason: EmailConfirmationFailureReason;
    duration_ms: number;
    attempt_number?: number;
    source?: EmailConfirmationSource;
  };
  email_confirmation_resend_blocked: BaseProps & {
    reason: 'cooldown';
    cooldown_seconds_left?: number;
    source?: EmailConfirmationSource;
  };
  email_confirmation_succeeded: BaseProps & {
    attempt_id?: string;
    duration_ms?: number;
    already_confirmed?: boolean;
    source?: EmailConfirmationSource;
  };
  email_confirmation_failed: BaseProps & {
    attempt_id?: string;
    reason: EmailConfirmationFailureReason;
    duration_ms?: number;
    source?: EmailConfirmationSource;
  };
  email_confirmation_continue_clicked: BaseProps & {
    already_confirmed?: boolean;
    source?: EmailConfirmationSource;
  };

  onboarding_started: BaseProps & {
    user_role: 'tutor' | 'student' | 'unknown';
  };
  onboarding_role_selected: BaseProps & {
    role: 'tutor' | 'student';
    user_role: 'tutor' | 'student';
    /** Distinct id. Разрешён только здесь: signup identify ещё не знает роль. */
    user_id?: number;
  };
  onboarding_step_viewed: BaseProps &
    InviteFunnelProps & {
      step: OnboardingStepName | string;
      step_index: number;
      total_steps: number;
      user_role: 'tutor' | 'student' | 'unknown';
    };
  onboarding_step_completed: BaseProps &
    InviteFunnelProps & {
      step: OnboardingStepName | string;
      step_index: number;
      total_steps: number;
      user_role: 'tutor' | 'student' | 'unknown';
    };
  onboarding_step_skipped: BaseProps & {
    step: OnboardingStepName | string;
    step_index: number;
    total_steps: number;
    user_role: 'tutor' | 'student' | 'unknown';
    skip_reason?: OnboardingSkipReason;
  };
  onboarding_step_failed: BaseProps & {
    step: OnboardingStepName | string;
    step_index: number;
    total_steps: number;
    user_role: 'tutor' | 'student' | 'unknown';
    reason: OnboardingStepFailReason;
  };
  onboarding_step_back: BaseProps & {
    from_step: OnboardingStepName | string;
    to_step: OnboardingStepName | string;
    step_index: number;
    total_steps: number;
    user_role: 'tutor' | 'student' | 'unknown';
  };
  onboarding_completed: BaseProps & {
    user_role: 'tutor' | 'student' | 'unknown';
    duration_ms?: number;
    completion_path?: 'tour_done' | 'skipped' | 'auto_no_steps' | 'unknown';
  };
  first_steps_screen_viewed: BaseProps & {
    screen: 'welcome' | 'checklist' | 'ready';
    user_role: 'tutor' | 'student' | 'unknown';
    steps_resolved?: number;
    steps_total?: number;
  };
  first_steps_action: BaseProps & {
    action:
      | 'start'
      | 'open_step'
      | 'start_step'
      | 'review'
      | 'finish'
      | 'finish_early'
      | 'board_hint_home'
      | 'invite_hint_home';
    user_role: 'tutor' | 'student' | 'unknown';
    step?: string;
  };
  first_steps_step_resolved: BaseProps & {
    step: string;
    mark: 'done' | 'skipped';
    source: 'skip' | 'auto' | 'tour' | 'copy';
    user_role: 'tutor' | 'student' | 'unknown';
  };
  first_steps_tour: BaseProps & {
    action: 'started' | 'advanced' | 'finished' | 'closed';
    step: string;
    user_role: 'tutor' | 'student' | 'unknown';
    anchor?: string;
    step_index?: number;
    total_steps?: number;
  };
  first_steps_call_phase: BaseProps & {
    phase: string;
    user_role: 'tutor' | 'student' | 'unknown';
  };
  first_steps_demo_cabinet: BaseProps & {
    status: 'ready' | 'removed' | 'failed';
    user_role: 'tutor';
  };

  student_invite_viewed: BaseProps & {
    source: string;
  };
  student_invite_submit: BaseProps & {
    attempt_id: string;
    source: string;
  };
  student_invited_success: BaseProps & {
    attempt_id?: string;
    invite_id?: string;
    source: string;
    invite_kind?: ProductAnalyticsInviteKind;
    is_first_invite?: boolean;
    duration_ms?: number;
    role?: ProductAnalyticsRole;
  };
  student_invite_failed: BaseProps & {
    attempt_id: string;
    source: string;
    reason: InviteFailureReason;
    duration_ms: number;
  };
  student_invite_link_copied: BaseProps & {
    invite_id?: string;
    source: string;
    invite_flow_version?: number;
    invite_tracking_id?: string;
  };
  student_invite_shared: BaseProps & {
    invite_id?: string;
    source: string;
  };

  // Новая форма приглашения (репетитор) — invite_flow_version: 2, см. ТЗ п.11
  student_invite_modal_viewed: InviteFlowV2Props & {
    source: InviteAnalyticsSource;
  };
  student_invite_message_copied: InviteFlowV2Props & {
    invite_id?: string;
    source: InviteAnalyticsSource;
  };
  student_invite_new_link_created: InviteFlowV2Props & {
    invite_id?: string;
    previous_invite_id?: string;
    source: InviteAnalyticsSource;
  };

  student_invite_opened: {
    event_version?: number;
    student_authenticated: boolean;
    invite_flow_version?: number;
    invite_tracking_id?: string;
    has_invite?: boolean;
    invite_progress_track?: InviteFunnelTrack;
    invite_progress_step?: InviteFunnelStep;
    invite_progress_current?: number;
    invite_progress_total?: number;
  };
  student_invite_accept_submit: {
    event_version?: number;
    attempt_id: string;
    student_authenticated: boolean;
    invite_flow_version?: number;
    invite_tracking_id?: string;
    has_invite?: boolean;
    invite_progress_track?: InviteFunnelTrack;
    invite_progress_step?: InviteFunnelStep;
    invite_progress_current?: number;
    invite_progress_total?: number;
  };
  invite_accepted_success: {
    event_version?: number;
    attempt_id?: string;
    student_authenticated?: boolean;
    role?: ProductAnalyticsRole;
    invite_kind?: ProductAnalyticsInviteKind;
    invite_flow_version?: number;
    invite_tracking_id?: string;
    classroom_created?: boolean;
    has_invite?: boolean;
    invite_progress_track?: InviteFunnelTrack;
    invite_progress_step?: InviteFunnelStep;
    invite_progress_current?: number;
    invite_progress_total?: number;
  };
  student_invite_accept_failed: {
    event_version?: number;
    attempt_id: string;
    student_authenticated: boolean;
    reason: InviteAcceptFailureReason;
    duration_ms?: number;
    invite_flow_version?: number;
    invite_tracking_id?: string;
    has_invite?: boolean;
    invite_progress_track?: InviteFunnelTrack;
    invite_progress_step?: InviteFunnelStep;
    invite_progress_current?: number;
    invite_progress_total?: number;
  };

  // Новая форма приглашения (страница ученика) — invite_flow_version: 2, см. ТЗ п.11
  student_invite_page_viewed: InviteFlowV2Props & {
    student_authenticated?: boolean;
  };
  student_invite_signup_clicked: InviteFlowV2Props & {
    source: InviteAnalyticsSource | 'invite';
  };
  student_invite_login_clicked: InviteFlowV2Props & {
    source: InviteAnalyticsSource | 'invite';
  };

  lesson_create_viewed: BaseProps & {
    source: string;
  };
  lesson_create_submit: BaseProps & {
    attempt_id: string;
    source: string;
    lesson_type?: ProductAnalyticsLessonType;
    is_recurring?: boolean;
  };
  lesson_created_success: BaseProps & {
    attempt_id?: string;
    lesson_id?: string;
    source: string;
    lesson_type: ProductAnalyticsLessonType;
    students_count?: number;
    is_recurring: boolean;
    is_first_lesson?: boolean;
    duration_ms?: number;
    has_description?: boolean;
    role?: ProductAnalyticsRole;
  };
  lesson_create_failed: BaseProps & {
    attempt_id: string;
    source: string;
    reason: LessonCreateFailureReason;
    duration_ms: number;
  };

  lesson_opened: {
    event_version?: number;
    lesson_id?: string;
    actor_role: ProductAnalyticsActorRole | ProductAnalyticsRole;
    source?: string;
    students_count?: number;
  };
  prejoin_viewed: {
    event_version?: number;
    lesson_id?: string;
    actor_role: ProductAnalyticsActorRole | ProductAnalyticsRole;
    source?: string;
  };
  lesson_started: {
    event_version?: number;
    lesson_id?: string;
    actor_role?: ProductAnalyticsActorRole | ProductAnalyticsRole;
    role?: ProductAnalyticsRole;
    source: ProductAnalyticsSource | string;
    lesson_type?: ProductAnalyticsLessonType;
    students_count?: number;
  };
  lesson_joined: {
    event_version?: number;
    lesson_id?: string;
    actor_role?: ProductAnalyticsActorRole | ProductAnalyticsRole;
    role?: ProductAnalyticsRole;
    source: ProductAnalyticsSource | string;
    lesson_type?: ProductAnalyticsLessonType;
    students_count?: number;
  };
  lesson_student_joined: {
    event_version?: number;
    lesson_id?: string;
    actor_role: 'tutor';
    role?: ProductAnalyticsRole;
    students_count: number;
    lesson_type?: ProductAnalyticsLessonType;
  };

  media_permission_requested: {
    event_version?: number;
    lesson_id?: string;
    attempt_id?: string;
    audio_requested: boolean;
    video_requested: boolean;
    source: 'prejoin' | 'lesson';
    /** @deprecated используйте audio_requested / video_requested */
    media_type?: MediaType;
  };
  media_permission_granted: {
    event_version?: number;
    lesson_id?: string;
    attempt_id?: string;
    media_type: MediaType;
  };
  media_permission_denied: {
    event_version?: number;
    lesson_id?: string;
    attempt_id?: string;
    media_type: MediaType;
    reason: PermissionFailureReason;
  };
  media_device_unavailable: {
    event_version?: number;
    lesson_id?: string;
    attempt_id?: string;
    media_type: MediaType;
    reason: PermissionFailureReason;
  };
  media_permission_help_opened: {
    event_version?: number;
    lesson_id?: string;
    media_type?: MediaType;
  };

  call_connect_attempted: {
    event_version?: number;
    lesson_id?: string;
    attempt_id: string;
    actor_role: ProductAnalyticsActorRole | ProductAnalyticsRole;
    attempt_number: number;
  };
  call_connected: {
    event_version?: number;
    lesson_id?: string;
    attempt_id?: string;
    actor_role?: ProductAnalyticsActorRole | ProductAnalyticsRole;
    role?: ProductAnalyticsRole;
    attempt_number?: number;
    duration_ms?: number;
    recovered_after_failure?: boolean;
    lesson_type?: ProductAnalyticsLessonType;
  };
  call_connection_failed: {
    event_version?: number;
    lesson_id?: string;
    attempt_id?: string;
    actor_role?: ProductAnalyticsActorRole | ProductAnalyticsRole;
    role?: ProductAnalyticsRole;
    attempt_number?: number;
    reason: CallFailureReason | ProductAnalyticsCallFailureReasonCompat;
    duration_ms?: number;
    retry_available?: boolean;
  };

  lesson_duration_reached: {
    event_version?: number;
    lesson_id?: string;
    actor_role: ProductAnalyticsActorRole | ProductAnalyticsRole;
    role?: ProductAnalyticsRole;
    duration_threshold?: LessonDurationThreshold;
    duration_min?: number;
    students_count?: number;
    student_joined?: boolean;
    /** connection — часы tutor; with_student — совместное присутствие. */
    duration_basis?: 'connection' | 'with_student';
    board_used?: boolean;
    screen_share_used?: boolean;
    used_board?: boolean;
    used_screenshare?: boolean;
    lesson_type?: ProductAnalyticsLessonType;
  };
  lesson_real_duration_reached: {
    event_version?: number;
    lesson_id?: string;
    actor_role: 'tutor';
    role?: ProductAnalyticsRole;
    duration_threshold: 5 | 15;
    overlap_seconds: number;
    students_count: number;
    student_joined: true;
    duration_basis: 'with_student';
    lesson_type?: ProductAnalyticsLessonType;
  };
  lesson_recording_started: {
    event_version?: number;
    lesson_id?: string;
    actor_role?: ProductAnalyticsActorRole;
    role?: ProductAnalyticsRole;
    participants_count?: number;
    format?: string;
  };
  lesson_recording_completed: {
    event_version?: number;
    lesson_id?: string;
    actor_role?: ProductAnalyticsActorRole;
    role?: ProductAnalyticsRole;
    duration_seconds?: number;
    participants_count?: number;
    format?: string;
    size_bucket?: FileUploadSizeBucket;
  };
  lesson_recording_failed: {
    event_version?: number;
    lesson_id?: string;
    actor_role?: ProductAnalyticsActorRole;
    role?: ProductAnalyticsRole;
    reason: LessonRecordingFailureReason;
    duration_seconds?: number;
    format?: string;
  };
  lesson_finished: {
    event_version?: number;
    lesson_id?: string;
    actor_role?: ProductAnalyticsActorRole | ProductAnalyticsRole;
    role?: ProductAnalyticsRole;
    total_duration_seconds?: number;
    finish_reason?: LessonFinishReason;
    students_joined_count?: number;
    duration_bucket?: ProductAnalyticsDurationBucket;
    lesson_type?: ProductAnalyticsLessonType;
    used_board?: boolean;
    used_screenshare?: boolean;
  };

  board_opened: {
    event_version?: number;
    lesson_id?: string;
    role?: ProductAnalyticsRole;
    source?: string;
  };
  board_used_meaningfully: {
    event_version?: number;
    lesson_id?: string;
    role?: ProductAnalyticsRole;
    trigger?: ProductAnalyticsBoardTrigger;
  };
  board_miro_paste: {
    event_version?: number;
    role?: ProductAnalyticsRole;
    source?: string;
    shape_count?: number;
    widget_types?: string;
    miro_host?: string;
  };
  math_element_created: { action?: string };
  math_element_edited: { action?: string };
  math_toolbar_used: { action?: string };
  math_latex_mode_opened: { action?: string };
  math_virtual_keyboard_opened: { action?: string };

  math_bank_open: {
    event_version?: number;
    source: MathBankAnalyticsSource;
    session_id: string;
    subject?: string;
  };
  math_bank_search: {
    event_version?: number;
    source: MathBankAnalyticsSource;
    session_id?: string;
    subject?: string;
    query_length?: number;
    grade?: number[];
    topic?: string[];
    difficulty?: string[];
    exam?: string;
    exam_task_numbers?: number[];
    task_type?: string[];
    favorites_only?: boolean;
  };
  math_task_open: {
    event_version?: number;
    source: MathBankAnalyticsSource;
    session_id?: string;
    task_id: string;
    subject: string;
    grade: number;
    topic_id?: string;
    task_type?: string;
    difficulty?: number;
  };
  math_task_insert_board: {
    event_version?: number;
    source: MathBankAnalyticsSource;
    session_id?: string;
    task_id: string;
    subject: string;
    grade: number;
    topic_id?: string;
    task_type?: string;
    difficulty?: number;
    time_to_insert_ms?: number;
  };
  math_task_insert_note: {
    event_version?: number;
    source: MathBankAnalyticsSource;
    session_id?: string;
    task_id: string;
    subject: string;
    grade: number;
    topic_id?: string;
    task_type?: string;
    difficulty?: number;
    time_to_insert_ms?: number;
  };
  math_task_copy: {
    event_version?: number;
    source: MathBankAnalyticsSource;
    session_id?: string;
    task_id: string;
    subject: string;
    grade: number;
    topic_id?: string;
    task_type?: string;
    difficulty?: number;
  };
  math_task_solution_open: {
    event_version?: number;
    source: MathBankAnalyticsSource;
    session_id?: string;
    task_id: string;
    subject: string;
    grade: number;
    topic_id?: string;
    task_type?: string;
    difficulty?: number;
  };
  math_task_answer_open: {
    event_version?: number;
    source: MathBankAnalyticsSource;
    session_id?: string;
    task_id: string;
    subject: string;
    grade: number;
    topic_id?: string;
    task_type?: string;
    difficulty?: number;
  };
  math_task_hint_open: {
    event_version?: number;
    source: MathBankAnalyticsSource;
    session_id?: string;
    task_id: string;
    subject: string;
    grade: number;
    topic_id?: string;
    task_type?: string;
    difficulty?: number;
  };
  math_task_favorite_toggle: {
    event_version?: number;
    source: MathBankAnalyticsSource;
    session_id?: string;
    task_id: string;
    action: MathBankFavoriteAction;
  };
  math_task_next_variant: {
    event_version?: number;
    source: MathBankAnalyticsSource;
    session_id?: string;
    task_id: string;
    subject: string;
    grade: number;
    topic_id?: string;
    task_type?: string;
    difficulty?: number;
  };
  task_report_opened: {
    event_version?: number;
    task_id: string;
    subject: string;
    grade?: string | number;
    topic_id?: string;
    task_type?: string;
    source?: string;
  };
  task_report_submitted: {
    event_version?: number;
    task_id: string;
    subject: string;
    grade?: string | number;
    topic_id?: string;
    task_type?: string;
    source?: string;
    has_comment: boolean;
    comment_length_bucket?: TaskReportCommentLengthBucket;
  };
  task_report_failed: {
    event_version?: number;
    task_id: string;
    subject: string;
    reason: TaskReportFailureReason;
  };

  product_limit_reached: {
    event_version?: number;
    limit_type: ProductLimitType;
    source: ProductLimitSource;
    file_category?: ProductLimitFileCategory;
    size_bucket?: ProductLimitSizeBucket;
    limit_exceeded_by?: LimitExceededBy;
    object_kind?: ProductLimitObjectKind;
    blocked_on?: ProductLimitBlockedOn;
  };

  file_upload_attempted: {
    event_version?: number;
    source: FileUploadSource;
    surface?: FileUploadSurface;
    file_category: FileUploadFileCategory;
    size_bucket: FileUploadSizeBucket;
  };
  file_upload_succeeded: {
    event_version?: number;
    source: FileUploadSource;
    surface?: FileUploadSurface;
    file_category: FileUploadFileCategory;
    size_bucket: FileUploadSizeBucket;
  };
  file_upload_rejected:
    | {
        event_version?: number;
        source: FileUploadSource;
        surface?: FileUploadSurface;
        reason: 'file_too_large';
        file_category: FileUploadFileCategory;
        size_bucket: FileUploadSizeBucket;
        limit_exceeded_by?: LimitExceededBy;
      }
    | {
        event_version?: number;
        source: FileUploadSource;
        surface?: FileUploadSurface;
        reason: Exclude<FileUploadRejectReason, 'file_too_large'>;
        file_category: FileUploadFileCategory;
        size_bucket: FileUploadSizeBucket;
      };

  subscription_pricing_viewed: {
    event_version?: number;
    source: SubscriptionAnalyticsSource;
    current_plan?: string;
  };
  subscription_plan_selected: {
    event_version?: number;
    subscription_flow_id: string;
    source: SubscriptionAnalyticsSource;
    current_plan?: string;
    target_plan: string;
    billing_period: SubscriptionBillingPeriod;
  } & SubscriptionOfferEventProps;
  subscription_billing_period_changed: {
    event_version?: number;
    billing_period: SubscriptionBillingPeriod;
    previous_billing_period: SubscriptionBillingPeriod;
  } & SubscriptionOfferEventProps;
  subscription_checkout_started: {
    event_version?: number;
    subscription_flow_id: string;
    source: SubscriptionAnalyticsSource;
    current_plan?: string;
    target_plan: string;
    billing_period: SubscriptionBillingPeriod;
  } & SubscriptionOfferEventProps;
  subscription_payment_redirected: {
    event_version?: number;
    subscription_flow_id: string;
    target_plan: string;
    billing_period: SubscriptionBillingPeriod;
  } & SubscriptionOfferEventProps;
  subscription_checkout_failed: {
    event_version?: number;
    subscription_flow_id: string;
    target_plan: string;
    billing_period: SubscriptionBillingPeriod;
    reason: SubscriptionCheckoutFailureReason;
  } & SubscriptionOfferEventProps;
  subscription_payment_returned: {
    event_version?: number;
    subscription_flow_id?: string;
    target_plan?: string;
    billing_period?: SubscriptionBillingPeriod;
    result: SubscriptionPaymentReturnResult;
  } & SubscriptionOfferEventProps;
  subscription_activated: {
    event_version?: number;
    subscription_flow_id?: string;
    plan: string;
    billing_period: SubscriptionBillingPeriod;
    activation_type: SubscriptionActivationType;
  } & SubscriptionOfferEventProps;
  subscription_management_opened: {
    event_version?: number;
    plan: string;
    billing_period?: SubscriptionBillingPeriod;
  };
  subscription_auto_renew_disabled: {
    event_version?: number;
    plan: string;
    billing_period: SubscriptionBillingPeriod;
  };
  subscription_auto_renew_enabled: {
    event_version?: number;
    plan: string;
    billing_period: SubscriptionBillingPeriod;
  };
  subscription_cancelled: {
    event_version?: number;
    plan: string;
    billing_period?: SubscriptionBillingPeriod;
  };
  subscription_renewal_succeeded: {
    event_version?: number;
    plan: string;
    billing_period: SubscriptionBillingPeriod;
  };
  subscription_renewal_failed: {
    event_version?: number;
    plan: string;
    billing_period: SubscriptionBillingPeriod;
    reason?: SubscriptionRenewalFailureReason;
  };
  subscription_expired: {
    event_version?: number;
    plan: string;
    billing_period?: SubscriptionBillingPeriod;
  };
  subscription_downgraded: {
    event_version?: number;
    previous_plan: string;
    new_plan: string;
    reason: SubscriptionDowngradeReason;
  };
  subscription_expiry_notice_shown: {
    event_version?: number;
    hours_left: number;
  };
  subscription_expiry_notice_renew_clicked: {
    event_version?: number;
    hours_left: number;
  };
  subscription_expiry_notice_dismissed: {
    event_version?: number;
    hours_left: number;
  };
  subscription_paywall_shown: {
    event_version?: number;
    source: 'product_limit';
    limit_type: SubscriptionPaywallLimitType;
    current_plan?: string;
  };
  subscription_paywall_upgrade_clicked: {
    event_version?: number;
    source: 'product_limit';
    limit_type: SubscriptionPaywallLimitType;
    current_plan?: string;
  };
  subscription_promo_code_submitted: {
    event_version?: number;
  };
  subscription_promo_code_applied: {
    event_version?: number;
  };
  subscription_promo_code_failed: {
    event_version?: number;
    reason: SubscriptionPromoFailureReason;
  };
  payment_confirmed: {
    event_version?: number;
    revenue: number;
    currency: 'RUB';
    confirmation: 'receiver' | 'unilateral';
  };

  feedback_prompt_shown: {
    event_version?: number;
    feedback_type: ProductAnalyticsFeedbackType;
    eligibility: ProductAnalyticsFeedbackEligibility;
    usage_duration_bucket: ProductAnalyticsFeedbackUsageDurationBucket;
    source: ProductAnalyticsFeedbackPromptSource;
  };
  feedback_prompt_opened: {
    event_version?: number;
    feedback_type: ProductAnalyticsFeedbackType;
    source: ProductAnalyticsFeedbackPromptSource;
  };
  feedback_prompt_dismissed: {
    event_version?: number;
    feedback_type: ProductAnalyticsFeedbackType;
    source: ProductAnalyticsFeedbackPromptSource;
  };
  feedback_submitted:
    | {
        event_version?: number;
        feedback_type: 'call';
        connection_quality: ProductAnalyticsFeedbackScore;
        stability: ProductAnalyticsFeedbackScore;
        media_quality: ProductAnalyticsFeedbackScore;
        comment?: string;
        source: ProductAnalyticsFeedbackPromptSource;
      }
    | {
        event_version?: number;
        feedback_type: 'board';
        usability: ProductAnalyticsFeedbackScore;
        stability: ProductAnalyticsFeedbackScore;
        responsiveness: ProductAnalyticsFeedbackScore;
        comment?: string;
        source: ProductAnalyticsFeedbackPromptSource;
      };
  feedback_support_clicked: {
    event_version?: number;
    feedback_type: ProductAnalyticsFeedbackType;
    source: ProductAnalyticsFeedbackSupportSource;
  };

  activation_help_opened: BaseProps & {
    screen: ActivationHelpScreen;
    reason: ActivationHelpReason | string;
  };
  activation_support_contacted: BaseProps & {
    screen: ActivationHelpScreen;
    reason: ActivationHelpReason | string;
    channel?: 'telegram' | 'vk' | 'email' | 'unknown';
  };
  activation_tutorial_started: BaseProps & {
    screen: ActivationHelpScreen;
    reason: ActivationHelpReason | string;
  };
  activation_tutorial_completed: BaseProps & {
    screen: ActivationHelpScreen;
    reason: ActivationHelpReason | string;
  };
  campaign_visit: BaseProps & {
    campaign_id: string;
    user_id?: number;
  };

  desktop_remote_control: {
    event_version?: number;
    action: DesktopRemoteControlAction;
    surface?: DesktopRemoteControlSurface;
    reason?: DesktopRemoteControlEndReason;
    blocker?: DesktopRemoteControlBlocker;
    shell?: DesktopAnalyticsShell;
    role?: ProductAnalyticsRole;
  };
  desktop_call_window: {
    event_version?: number;
    action: DesktopCallWindowAction;
    source: DesktopCallWindowSource;
    shell?: DesktopAnalyticsShell;
  };
  desktop_screen_share: {
    event_version?: number;
    action: DesktopScreenShareAction;
    kind?: DesktopScreenShareKind;
    surface?: DesktopScreenShareSurface;
    shell?: DesktopAnalyticsShell;
  };
  desktop_annotation: {
    event_version?: number;
    action: DesktopAnnotationAction;
    tool?: DesktopAnnotationTool;
    shell?: DesktopAnalyticsShell;
  };
  desktop_app: {
    event_version?: number;
    action: DesktopAppAction;
    shell?: DesktopAnalyticsShell;
  };

  shortcut_settings_opened: ShortcutAnalyticsProps;
  shortcut_binding_changed: ShortcutAnalyticsProps;
  shortcut_binding_added: ShortcutAnalyticsProps;
  shortcut_binding_removed: ShortcutAnalyticsProps;
  shortcut_binding_disabled: ShortcutAnalyticsProps;
  shortcut_binding_reset: ShortcutAnalyticsProps;
  shortcut_settings_reset: ShortcutAnalyticsProps;
  shortcut_conflict_detected: ShortcutAnalyticsProps & { conflict_type?: string };
  shortcut_conflict_resolved: ShortcutAnalyticsProps & { resolution_type?: string };
  shortcut_action_triggered: ShortcutAnalyticsProps & {
    context?: string;
    input_type?: 'keyboard' | 'mouse' | 'mixed';
    is_custom?: boolean;
    is_system_global?: boolean;
    trigger_mode?: 'press' | 'hold';
  };
  shortcut_global_registration_failed: ShortcutAnalyticsProps;
};

type ShortcutAnalyticsProps = {
  event_version?: number;
  action_id?: string;
  category?: string;
  platform?: string;
  app_type?: 'web' | 'electron';
};

/** Совместимость со старым enum причин ошибки звонка. */
type ProductAnalyticsCallFailureReasonCompat =
  'token_error' | 'connection_error' | 'permission_error' | 'unknown';

export type TrackableEventName = Extract<EventName, keyof ProductAnalyticsEventMap>;

export type TrackProductEventArgs<T extends TrackableEventName> = [
  eventName: T,
  properties: ProductAnalyticsEventMap[T],
];
