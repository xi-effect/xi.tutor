import type { AssignmentStatus, StudentWorkStatus } from './types';

export const assignmentStatusClass: Record<AssignmentStatus, string> = {
  draft: 'text-text-secondary',
  scheduled: 'text-text-link',
  open: 'text-brand-80',
  closed: 'text-text-secondary',
};

export const studentStatusClass: Record<StudentWorkStatus, string> = {
  not_started: 'text-text-secondary',
  in_progress: 'text-brand-80',
  pending_review: 'text-tag-orange-accent',
  reviewed: 'text-status-success-text',
};
