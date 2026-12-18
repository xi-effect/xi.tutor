export type ProductAnalyticsRole = 'tutor' | 'student' | 'parent' | 'unknown';

export type ProductAnalyticsActorRole = 'tutor' | 'student';

export type ProductAnalyticsSource =
  | 'main'
  | 'schedule'
  | 'classroom'
  | 'classrooms'
  | 'materials'
  | 'call'
  | 'invite'
  | 'onboarding'
  | 'students'
  | 'lesson'
  | 'quick_action'
  | 'direct'
  | 'direct_link'
  | 'notification'
  | 'landing'
  | 'login'
  | 'unknown';

export type SignupEntryPoint = 'landing' | 'invite' | 'login' | 'direct' | 'unknown';

/**
 * Источник открытия сценария приглашения ученика. Надмножество значений, которые
 * реально используются в проекте (`main`, `classrooms`) и значений из ТЗ v2
 * (`onboarding`, `students`, `classroom`), чтобы не ломать текущие вызовы.
 */
export type InviteAnalyticsSource =
  'main' | 'classrooms' | 'classroom' | 'students' | 'onboarding' | 'unknown';

export type ProductAnalyticsLessonType = 'individual' | 'group' | 'unknown';

export type ProductAnalyticsInviteKind = 'student' | 'group' | 'unknown';

export type ProductAnalyticsCallFailureReason =
  'token_error' | 'connection_error' | 'permission_error' | 'unknown';

export type CallFailureReason =
  | 'token_error'
  | 'permission_error'
  | 'network_error'
  | 'timeout'
  | 'ice_failed'
  | 'server_unavailable'
  | 'unsupported_browser'
  | 'unknown';

export type SignupFailureReason =
  'email_exists' | 'network_error' | 'timeout' | 'rate_limited' | 'server_error' | 'unknown';

export type SigninFailureReason =
  'user_not_found' | 'invalid_credentials' | 'network_error' | 'server_error' | 'unknown';

export type SigninAnalyticsSource = 'invite' | 'signin' | 'unknown';

/** Трек UI-воронки ученика по individual invite. */
export type InviteFunnelTrack = 'signup' | 'signin' | 'already_auth';

/** Шаг UI-воронки. `accept_direct` — авторизованный ученик сразу на принятии, без signup/signin. */
export type InviteFunnelStep =
  'invite_open' | 'auth' | 'email' | 'welcome_role' | 'accept' | 'accept_direct';

export type SignupValidationFailureReason =
  'required_field' | 'invalid_email' | 'weak_password' | 'terms_not_accepted' | 'multiple_fields';

/** Безопасные enum-имена полей для auth_signup_validation_failed (без PII). */
export type SignupValidationFailedField = 'display_name' | 'email' | 'password' | 'terms';

export type ActivationHelpReason = 'need_help' | 'stuck_on_step' | 'contact_support' | 'unknown';

export type EmailConfirmationSource = 'signup' | 'session_restore' | 'email_link' | 'unknown';

export type EmailConfirmationFailureReason =
  'expired' | 'invalid_token' | 'already_confirmed' | 'network_error' | 'server_error' | 'unknown';

export type InviteFailureReason =
  'limit_reached' | 'invalid_data' | 'network_error' | 'server_error' | 'unknown';

export type InviteAcceptFailureReason =
  | 'invite_not_found'
  | 'already_connected'
  | 'self_invite'
  | 'authentication_required'
  | 'network_error'
  | 'server_error'
  | 'unknown';

export type LessonCreateFailureReason =
  | 'no_students'
  | 'invalid_time'
  | 'schedule_conflict'
  | 'validation_error'
  | 'network_error'
  | 'server_error'
  | 'unknown';

export type PermissionFailureReason =
  'user_denied' | 'browser_blocked' | 'device_missing' | 'device_busy' | 'unsupported' | 'unknown';

export type HttpStatusGroup = '4xx' | '5xx' | 'none';

export type OnboardingStepName =
  'email_confirmation' | 'profile' | 'role_selection' | 'training' | 'completed';

export type OnboardingStepFailReason =
  'validation_error' | 'network_error' | 'server_error' | 'unknown';

export type OnboardingSkipReason = 'later' | 'dismiss' | 'no_steps' | 'unknown';

export type MediaType = 'camera' | 'microphone' | 'camera_and_microphone';

export type LessonDurationThreshold = 5 | 15 | 30 | 45 | 60;

export type LessonFinishReason =
  'user_left' | 'lesson_ended' | 'connection_lost' | 'browser_closed' | 'kicked' | 'unknown';

export type ActivationHelpScreen =
  | 'signup'
  | 'email_confirmation'
  | 'onboarding'
  | 'student_invite'
  | 'lesson_create'
  | 'prejoin'
  | 'call';

export type ProductAnalyticsDurationBucket = '5-15' | '15-30' | '30-45' | '45+';

export type LessonRecordingFailureReason =
  | 'capture_denied'
  | 'capture_unsupported'
  | 'desktop_rejected'
  | 'recorder_error'
  | 'sink_error'
  | 'conference_unavailable'
  | 'unknown';

/** Действие в режиме удалённого управления компьютером. */
export type DesktopRemoteControlAction =
  | 'open'
  | 'grant'
  | 'revoke'
  | 'pause'
  | 'resume'
  | 'cancel'
  | 'allow'
  | 'deny'
  | 'download'
  | 'settings'
  | 'choose_screen'
  | 'choose'
  | 'request'
  | 'release'
  | 'ended';

export type DesktopRemoteControlSurface = 'header' | 'dialog' | 'bar' | 'toolbar' | 'viewer';

/** Почему сессия управления закончилась. Совпадает с причинами на стороне репетитора. */
export type DesktopRemoteControlEndReason =
  | 'revoked'
  | 'shortcut'
  | 'released'
  | 'left'
  | 'unavailable'
  | 'no-response'
  | 'timeout'
  | 'disconnected'
  | 'system'
  | 'replaced';

export type DesktopRemoteControlBlocker =
  | 'desktop'
  | 'unsupported'
  | 'permission'
  | 'share'
  | 'window'
  | 'display-unknown'
  | 'display-unreachable';

export type DesktopCallWindowAction = 'open' | 'close';
export type DesktopCallWindowSource = 'header' | 'compact' | 'minimize' | 'shortcut';

export type DesktopScreenShareAction = 'confirm' | 'cancel' | 'stop';
export type DesktopScreenShareKind = 'screen' | 'window';
export type DesktopScreenShareSurface = 'picker' | 'toolbar' | 'overlay';

export type DesktopAnnotationAction = 'tool' | 'color' | 'undo' | 'clear' | 'back_to_call';
export type DesktopAnnotationTool = 'pointer' | 'pen' | 'highlighter' | 'eraser';

export type DesktopAppAction = 'install' | 'download' | 'check' | 'open_page' | 'support';

export type DesktopAnalyticsShell = 'electron' | 'browser';

export type ProductAnalyticsBoardTrigger = 'duration' | 'objects' | 'collaboration';

export type MathBankAnalyticsSource = 'page' | 'board' | 'editor';

export type MathBankFavoriteAction = 'add' | 'remove';

export type TaskReportCommentLengthBucket = '1_50' | '51_150' | '151_300' | '300_plus';

export type TaskReportFailureReason =
  'network_error' | 'server_error' | 'validation_error' | 'unknown';

export type ProductLimitType = 'file_size' | 'storage' | 'board_objects' | 'classrooms' | 'other';

export type ProductLimitSource = 'materials' | 'classroom' | 'board' | 'other';

export type ProductLimitFileCategory = 'image' | 'document' | 'other';

export type FileSizeBucket =
  | '0_1mb'
  | '1_2mb'
  | '2_5mb'
  | '5_10mb'
  | '10_20mb'
  | '20_30mb'
  | '30_50mb'
  | '50_100mb'
  | '100mb_plus';

export type ProductLimitSizeBucket = FileSizeBucket;

export type FileUploadSource = 'materials' | 'classroom' | 'board' | 'profile_avatar' | 'other';

/** Экран, на котором пользователь выбирал аватар. Нужен, чтобы не смешивать лимиты welcome и профиля. */
export type FileUploadSurface = 'welcome' | 'profile';

export type FileUploadFileCategory = ProductLimitFileCategory;

export type FileUploadSizeBucket = FileSizeBucket;

export type LimitExceededBy =
  'up_to_25_percent' | '25_50_percent' | '50_100_percent' | '2x_3x' | '3x_plus';

export type FileUploadRejectReason =
  'file_too_large' | 'unsupported_type' | 'upload_error' | 'unknown';

export type ProductLimitBlockedOn = 'client' | 'api';

export type ProductLimitObjectKind = 'elements' | 'pdf' | 'file' | 'presentation' | 'audio';

export type ProductAnalyticsFeedbackType = 'call' | 'board';

export type ProductAnalyticsFeedbackScore = 1 | 2 | 3 | 4 | 5;

export type ProductAnalyticsFeedbackPromptSource = 'post_lesson';

export type ProductAnalyticsFeedbackEligibility = 'call_only' | 'board_only' | 'both';

export type ProductAnalyticsFeedbackUsageDurationBucket =
  '15_30m' | '30_45m' | '45_60m' | '60m_plus';

export type ProductAnalyticsFeedbackSupportSource = 'feedback_modal';

export type SubscriptionBillingPeriod = 'month' | 'quarter' | 'half_year' | 'year';

/** Коммерческие поля воронки. Старые события остаются валидными без них. */
export type SubscriptionOfferAnalytics = {
  periodDays?: number;
  apiPeriod?: string;
  amountRub?: number;
  discountRub?: number;
  promoActive?: boolean;
  shouldAutoRenew?: boolean;
};

export type SubscriptionAnalyticsSource =
  | 'expiry_notice'
  | 'new_year_promo'
  | 'settings'
  | 'pricing'
  | 'product_limit'
  | 'classrooms_limit'
  | 'board_objects_limit'
  | 'file_size_limit'
  | 'storage_limit'
  | 'other';

export type SubscriptionActivationType = 'new' | 'upgrade' | 'resume' | 'extend';

export type SubscriptionCheckoutFailureReason =
  'payment_create_failed' | 'invalid_plan' | 'already_subscribed' | 'network_error' | 'unknown';

export type SubscriptionPaymentReturnResult =
  'success' | 'pending' | 'cancelled' | 'failed' | 'unknown';

export type SubscriptionRenewalFailureReason =
  'insufficient_funds' | 'payment_method_failed' | 'provider_error' | 'internal_error' | 'unknown';

export type SubscriptionDowngradeReason = 'expired' | 'cancelled' | 'payment_failed' | 'manual';

export type SubscriptionPaywallLimitType =
  'file_size' | 'board_objects' | 'classrooms' | 'storage' | 'other';

export type SubscriptionPromoFailureReason =
  'invalid' | 'expired' | 'not_applicable' | 'already_used' | 'unknown';

export type UmamiPrimitive = string | number | boolean;
export type UmamiEventPayload = Record<
  string,
  UmamiPrimitive | UmamiPrimitive[] | null | undefined
>;

export type CommonActivationProperties = {
  event_version?: number;
  activation_flow_id?: string;
  user_role?: ProductAnalyticsRole;
  onboarding_stage?: string;
  entry_point?: string;
};
