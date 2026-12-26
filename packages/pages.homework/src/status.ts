import type { AssignmentStatus, StudentWorkStatus } from './types';

const neutral = '!border-gray-90 bg-gray-20 text-gray-90';
const brand = '!border-brand-100 bg-brand-20 text-brand-100';
const progress = '!border-violet-100 bg-violet-20 text-violet-100';
const success = '!border-green-100 bg-green-0 text-green-100';
const danger = '!border-red-100 bg-red-0 text-red-100';

export const assignmentStatusBadgeClass: Record<AssignmentStatus, string> = {
  draft: neutral,
  scheduled: brand,
  open: brand,
  closed: neutral,
};

export const studentStatusBadgeClass: Record<StudentWorkStatus, string> = {
  not_started: neutral,
  in_progress: brand,
  pending_review: progress,
  reviewed: success,
  needs_revision: danger,
};

export const attentionBadgeClass = danger;
