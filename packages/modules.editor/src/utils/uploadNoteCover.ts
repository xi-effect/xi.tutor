import { toast } from 'sonner';
import i18n from 'i18next';
import {
  beginFileUploadAttempt,
  isFileNameTooLong,
  MAX_FILENAME_LENGTH,
  rejectFileUploadFromError,
  rejectFileUploadFromEvaluation,
  trackFileSizeLimitFromUploadError,
  trackSubscriptionPaywallShown,
  trackUploadEvaluationLimit,
  uploadFileIdRequest,
} from 'common.services';
import {
  formatMegabytes,
  getMaxImageBytes,
  isCurrentUserTutor,
  tryStartUpload,
} from 'common.subscription';
import { optimizeImage } from './optimizeImage';

function t(key: string, options?: Record<string, unknown>) {
  return i18n.t(key, { ns: 'editor', ...options });
}

export async function uploadNoteCoverFile(file: File, token: string): Promise<string | null> {
  const attempt = beginFileUploadAttempt('other', file);

  if (isFileNameTooLong(file.name)) {
    attempt.reject('unknown');
    toast.error(t('upload.fileNameTooLong'), {
      description: t('upload.fileNameTooLongDesc', { max: MAX_FILENAME_LENGTH }),
    });
    return null;
  }

  const result = tryStartUpload(file, 'image');
  if (!result.ok) {
    trackUploadEvaluationLimit(result, file, 'other');
    rejectFileUploadFromEvaluation(attempt, result);
    if (result.reason === 'size') {
      if (isCurrentUserTutor()) {
        trackSubscriptionPaywallShown({ limitType: 'file_size', currentPlan: result.planId }, 5000);
      }
      toast.error(t('toast.fileTooLarge'), {
        description: i18n.t('limits.fileTooLarge', {
          ns: 'subscription',
          plan: i18n.t(`plans.${result.planId}`, { ns: 'subscription' }),
          kind: i18n.t('limits.fileKindImage', { ns: 'subscription' }),
          size: formatMegabytes(result.maxBytes),
        }),
      });
    }
    return null;
  }

  try {
    const optimized = await optimizeImage(file);
    const toUpload = optimized.size <= file.size ? optimized : file;
    const src = await uploadFileIdRequest({ file: toUpload, token });
    attempt.succeed();
    return src;
  } catch (err) {
    console.error(err);
    rejectFileUploadFromError(attempt, err, {
      fileSize: file.size,
      maxBytes: getMaxImageBytes(),
    });
    trackFileSizeLimitFromUploadError(err, file, 'other', getMaxImageBytes());
    toast.error(t('toast.imageUploadError'));
    return null;
  }
}
