import { queryClient } from 'common.config';
import { fetchFreshContentToken, isPublicAssetSrc } from 'common.services';
import { CachedAssetError, getAxiosStatus, resolveAssetUrl } from '../../../utils/resolveAssetUrl';
import { normalizeStoredFileSrc } from '../../../utils/storedFileSrc';

export function audioErrorStatus(error: unknown) {
  return error instanceof CachedAssetError ? error.status : getAxiosStatus(error);
}

// Лимит относится к файлу, а не к токену. Обновление React Query может
// перезапустить effect с новым токеном до окончания первой попытки.
export function createAudioLoader(src: string, ydocId: string) {
  let refreshed = false;
  let manual = false;
  const isPublic = isPublicAssetSrc(src);
  const file = isPublic ? src : normalizeStoredFileSrc(src) || src;
  return {
    retry() {
      refreshed = false;
      manual = true;
    },
    async load(token: string, cancelled: () => boolean) {
      // Внешний URL можно передать плееру, но нельзя отправлять ему x-content-token.
      if (!isPublic && /^https?:\/\//i.test(file)) return file;
      const ignoreNegativeCache = manual;
      manual = false;
      try {
        return await resolveAssetUrl(file, token, { ignoreNegativeCache });
      } catch (error) {
        if (cancelled()) return null;
        // В том числе когда первый запрос получил 403 перед размонтированием плеера.
        const status = audioErrorStatus(error);
        if (refreshed || !ydocId || status !== 403 || !/^[\w-]+$/.test(file)) {
          throw error;
        }
        refreshed = true;
        const fresh = await fetchFreshContentToken(queryClient, { rejectedToken: token, ydocId });
        if (cancelled()) return null;
        if (!fresh || fresh === token) throw error;
        return resolveAssetUrl(file, fresh);
      }
    },
  };
}

const reported = new WeakSet<Error>();

export function shouldReportAudioError(error: unknown) {
  if (error instanceof CachedAssetError) return false;
  if (!(error instanceof Error)) return true;
  if (reported.has(error)) return false;
  reported.add(error);
  return true;
}
