export const PRODUCT_ANALYTICS_EVENTS = {
  // Auth / signup
  AUTH_SIGNUP_VIEWED: 'auth_signup_viewed',
  AUTH_SIGNUP_SUBMIT: 'auth_signup_submit',
  AUTH_SIGNUP_VALIDATION_FAILED: 'auth_signup_validation_failed',
  AUTH_SIGNUP_SUCCEEDED: 'auth_signup_succeeded',
  AUTH_SIGNUP_FAILED: 'auth_signup_failed',
  AUTH_FIRST_AUTHENTICATED_SESSION: 'auth_first_authenticated_session',

  // Auth / signin
  AUTH_SIGNIN_SUBMIT: 'auth_signin_submit',
  AUTH_SIGNIN_FAILED: 'auth_signin_failed',
  AUTH_SIGNIN_SUCCEEDED: 'auth_signin_succeeded',

  // Email confirmation
  EMAIL_CONFIRMATION_VIEWED: 'email_confirmation_viewed',
  EMAIL_CONFIRMATION_RESEND_SUBMIT: 'email_confirmation_resend_submit',
  EMAIL_CONFIRMATION_RESEND_SUCCEEDED: 'email_confirmation_resend_succeeded',
  EMAIL_CONFIRMATION_RESEND_FAILED: 'email_confirmation_resend_failed',
  EMAIL_CONFIRMATION_RESEND_BLOCKED: 'email_confirmation_resend_blocked',
  EMAIL_CONFIRMATION_SUCCEEDED: 'email_confirmation_succeeded',
  EMAIL_CONFIRMATION_FAILED: 'email_confirmation_failed',
  EMAIL_CONFIRMATION_CONTINUE_CLICKED: 'email_confirmation_continue_clicked',

  // Onboarding
  ONBOARDING_STARTED: 'onboarding_started',
  ONBOARDING_ROLE_SELECTED: 'onboarding_role_selected',
  ONBOARDING_STEP_VIEWED: 'onboarding_step_viewed',
  ONBOARDING_STEP_COMPLETED: 'onboarding_step_completed',
  ONBOARDING_STEP_SKIPPED: 'onboarding_step_skipped',
  ONBOARDING_STEP_FAILED: 'onboarding_step_failed',
  ONBOARDING_STEP_BACK: 'onboarding_step_back',
  ONBOARDING_COMPLETED: 'onboarding_completed',

  // First steps (training guide)
  FIRST_STEPS_SCREEN_VIEWED: 'first_steps_screen_viewed',
  FIRST_STEPS_ACTION: 'first_steps_action',
  FIRST_STEPS_STEP_RESOLVED: 'first_steps_step_resolved',
  FIRST_STEPS_TOUR: 'first_steps_tour',
  FIRST_STEPS_CALL_PHASE: 'first_steps_call_phase',
  FIRST_STEPS_DEMO_CABINET: 'first_steps_demo_cabinet',

  // Student invite (tutor)
  STUDENT_INVITE_VIEWED: 'student_invite_viewed',
  STUDENT_INVITE_SUBMIT: 'student_invite_submit',
  STUDENT_INVITED_SUCCESS: 'student_invited_success',
  STUDENT_INVITE_FAILED: 'student_invite_failed',
  STUDENT_INVITE_LINK_COPIED: 'student_invite_link_copied',
  STUDENT_INVITE_SHARED: 'student_invite_shared',

  // Student invite v2 (tutor) — invite_flow_version: 2
  STUDENT_INVITE_MODAL_VIEWED: 'student_invite_modal_viewed',
  STUDENT_INVITE_MESSAGE_COPIED: 'student_invite_message_copied',
  STUDENT_INVITE_NEW_LINK_CREATED: 'student_invite_new_link_created',

  // Student invite (student)
  STUDENT_INVITE_OPENED: 'student_invite_opened',
  STUDENT_INVITE_ACCEPT_SUBMIT: 'student_invite_accept_submit',
  INVITE_ACCEPTED_SUCCESS: 'invite_accepted_success',
  STUDENT_INVITE_ACCEPT_FAILED: 'student_invite_accept_failed',

  // Student invite v2 (student) — invite_flow_version: 2
  STUDENT_INVITE_PAGE_VIEWED: 'student_invite_page_viewed',
  STUDENT_INVITE_SIGNUP_CLICKED: 'student_invite_signup_clicked',
  STUDENT_INVITE_LOGIN_CLICKED: 'student_invite_login_clicked',

  // Lesson create
  LESSON_CREATE_VIEWED: 'lesson_create_viewed',
  LESSON_CREATE_SUBMIT: 'lesson_create_submit',
  LESSON_CREATED_SUCCESS: 'lesson_created_success',
  LESSON_CREATE_FAILED: 'lesson_create_failed',

  // Lesson / call lifecycle
  LESSON_OPENED: 'lesson_opened',
  PREJOIN_VIEWED: 'prejoin_viewed',
  LESSON_STARTED: 'lesson_started',
  LESSON_JOINED: 'lesson_joined',
  LESSON_STUDENT_JOINED: 'lesson_student_joined',
  LESSON_DURATION_REACHED: 'lesson_duration_reached',
  LESSON_REAL_DURATION_REACHED: 'lesson_real_duration_reached',
  LESSON_FINISHED: 'lesson_finished',
  LESSON_RECORDING_STARTED: 'lesson_recording_started',
  LESSON_RECORDING_COMPLETED: 'lesson_recording_completed',
  LESSON_RECORDING_FAILED: 'lesson_recording_failed',

  // Media permissions
  MEDIA_PERMISSION_REQUESTED: 'media_permission_requested',
  MEDIA_PERMISSION_GRANTED: 'media_permission_granted',
  MEDIA_PERMISSION_DENIED: 'media_permission_denied',
  MEDIA_DEVICE_UNAVAILABLE: 'media_device_unavailable',
  MEDIA_PERMISSION_HELP_OPENED: 'media_permission_help_opened',

  // Call connection
  CALL_CONNECT_ATTEMPTED: 'call_connect_attempted',
  CALL_CONNECTED: 'call_connected',
  CALL_CONNECTION_FAILED: 'call_connection_failed',

  // Board (existing)
  BOARD_OPENED: 'board_opened',
  BOARD_USED_MEANINGFULLY: 'board_used_meaningfully',
  BOARD_MIRO_PASTE: 'board_miro_paste',
  MATH_ELEMENT_CREATED: 'math_element_created',
  MATH_ELEMENT_EDITED: 'math_element_edited',
  MATH_TOOLBAR_USED: 'math_toolbar_used',
  MATH_LATEX_MODE_OPENED: 'math_latex_mode_opened',
  MATH_VIRTUAL_KEYBOARD_OPENED: 'math_virtual_keyboard_opened',

  // Math task bank
  MATH_BANK_OPEN: 'math_bank_open',
  MATH_BANK_SEARCH: 'math_bank_search',
  MATH_TASK_OPEN: 'math_task_open',
  MATH_TASK_INSERT_BOARD: 'math_task_insert_board',
  MATH_TASK_INSERT_NOTE: 'math_task_insert_note',
  MATH_TASK_COPY: 'math_task_copy',
  MATH_TASK_SOLUTION_OPEN: 'math_task_solution_open',
  MATH_TASK_ANSWER_OPEN: 'math_task_answer_open',
  MATH_TASK_HINT_OPEN: 'math_task_hint_open',
  MATH_TASK_FAVORITE_TOGGLE: 'math_task_favorite_toggle',
  MATH_TASK_NEXT_VARIANT: 'math_task_next_variant',

  // Task report (all subjects)
  TASK_REPORT_OPENED: 'task_report_opened',
  TASK_REPORT_SUBMITTED: 'task_report_submitted',
  TASK_REPORT_FAILED: 'task_report_failed',

  // Product limits (baseline before subscription)
  PRODUCT_LIMIT_REACHED: 'product_limit_reached',

  // File upload funnel
  FILE_UPLOAD_ATTEMPTED: 'file_upload_attempted',
  FILE_UPLOAD_SUCCEEDED: 'file_upload_succeeded',
  FILE_UPLOAD_REJECTED: 'file_upload_rejected',

  // Payments
  PAYMENT_CONFIRMED: 'payment_confirmed',

  // Subscription monetization funnel
  SUBSCRIPTION_PRICING_VIEWED: 'subscription_pricing_viewed',
  SUBSCRIPTION_PLAN_SELECTED: 'subscription_plan_selected',
  SUBSCRIPTION_BILLING_PERIOD_CHANGED: 'subscription_billing_period_changed',
  SUBSCRIPTION_CHECKOUT_STARTED: 'subscription_checkout_started',
  SUBSCRIPTION_PAYMENT_REDIRECTED: 'subscription_payment_redirected',
  SUBSCRIPTION_CHECKOUT_FAILED: 'subscription_checkout_failed',
  SUBSCRIPTION_PAYMENT_RETURNED: 'subscription_payment_returned',
  SUBSCRIPTION_ACTIVATED: 'subscription_activated',
  SUBSCRIPTION_MANAGEMENT_OPENED: 'subscription_management_opened',
  SUBSCRIPTION_AUTO_RENEW_DISABLED: 'subscription_auto_renew_disabled',
  SUBSCRIPTION_AUTO_RENEW_ENABLED: 'subscription_auto_renew_enabled',
  SUBSCRIPTION_CANCELLED: 'subscription_cancelled',
  SUBSCRIPTION_RENEWAL_SUCCEEDED: 'subscription_renewal_succeeded',
  SUBSCRIPTION_RENEWAL_FAILED: 'subscription_renewal_failed',
  SUBSCRIPTION_EXPIRED: 'subscription_expired',
  SUBSCRIPTION_DOWNGRADED: 'subscription_downgraded',
  SUBSCRIPTION_EXPIRY_NOTICE_SHOWN: 'subscription_expiry_notice_shown',
  SUBSCRIPTION_EXPIRY_NOTICE_RENEW_CLICKED: 'subscription_expiry_notice_renew_clicked',
  SUBSCRIPTION_EXPIRY_NOTICE_DISMISSED: 'subscription_expiry_notice_dismissed',
  SUBSCRIPTION_PAYWALL_SHOWN: 'subscription_paywall_shown',
  SUBSCRIPTION_PAYWALL_UPGRADE_CLICKED: 'subscription_paywall_upgrade_clicked',
  SUBSCRIPTION_PROMO_CODE_SUBMITTED: 'subscription_promo_code_submitted',
  SUBSCRIPTION_PROMO_CODE_APPLIED: 'subscription_promo_code_applied',
  SUBSCRIPTION_PROMO_CODE_FAILED: 'subscription_promo_code_failed',

  // Post-lesson feedback
  FEEDBACK_PROMPT_SHOWN: 'feedback_prompt_shown',
  FEEDBACK_PROMPT_OPENED: 'feedback_prompt_opened',
  FEEDBACK_PROMPT_DISMISSED: 'feedback_prompt_dismissed',
  FEEDBACK_SUBMITTED: 'feedback_submitted',
  FEEDBACK_SUPPORT_CLICKED: 'feedback_support_clicked',

  // Email / campaign attribution
  CAMPAIGN_VISIT: 'campaign_visit',

  // Desktop app: remote control, floating call, share picker, annotations, updater
  DESKTOP_REMOTE_CONTROL: 'desktop_remote_control',
  DESKTOP_CALL_WINDOW: 'desktop_call_window',
  DESKTOP_SCREEN_SHARE: 'desktop_screen_share',
  DESKTOP_ANNOTATION: 'desktop_annotation',
  DESKTOP_APP: 'desktop_app',

  // Activation help (P1)
  ACTIVATION_HELP_OPENED: 'activation_help_opened',
  ACTIVATION_SUPPORT_CONTACTED: 'activation_support_contacted',
  ACTIVATION_TUTORIAL_STARTED: 'activation_tutorial_started',
  ACTIVATION_TUTORIAL_COMPLETED: 'activation_tutorial_completed',

  SHORTCUT_SETTINGS_OPENED: 'shortcut_settings_opened',
  SHORTCUT_BINDING_CHANGED: 'shortcut_binding_changed',
  SHORTCUT_BINDING_ADDED: 'shortcut_binding_added',
  SHORTCUT_BINDING_REMOVED: 'shortcut_binding_removed',
  SHORTCUT_BINDING_DISABLED: 'shortcut_binding_disabled',
  SHORTCUT_BINDING_RESET: 'shortcut_binding_reset',
  SHORTCUT_SETTINGS_RESET: 'shortcut_settings_reset',
  SHORTCUT_CONFLICT_DETECTED: 'shortcut_conflict_detected',
  SHORTCUT_CONFLICT_RESOLVED: 'shortcut_conflict_resolved',
  SHORTCUT_ACTION_TRIGGERED: 'shortcut_action_triggered',
  SHORTCUT_GLOBAL_REGISTRATION_FAILED: 'shortcut_global_registration_failed',
} as const;

export type ProductAnalyticsEventName =
  (typeof PRODUCT_ANALYTICS_EVENTS)[keyof typeof PRODUCT_ANALYTICS_EVENTS];

/** Устаревшие события. Не отправлять: канонические имена их заменяют. */
export const DEPRECATED_ANALYTICS_EVENTS = {
  AUTH_SIGNUP_BUTTON: 'auth-signup-button',
  /** Клик по флагу без свойств. Заменён на `task_report_opened`. */
  MATH_BANK_TASK_REPORT: 'math-bank-task-report',
  /** Отправка с текстом комментария. Заменена на `task_report_submitted`. */
  MATH_TASK_REPORT: 'math_task_report',
} as const;
