import {
  HocuspocusProvider,
  HocuspocusProviderWebsocket,
  WebSocketStatus,
  type onAuthenticatedParameters,
  type onAuthenticationFailedParameters,
  type onStatusParameters,
  type onSyncedParameters,
} from '@hocuspocus/provider';
import { queryClient } from 'common.config';
import {
  isRecoverableCollabAuthReason,
  recoverCollabSocket,
  shareCollabRecovery,
  useCurrentUser,
  type CollabRecovery,
} from 'common.services';
import { useLayoutEffect, useMemo, useRef, useState, useCallback } from 'react';
import { toast } from 'sonner';
import {
  computed,
  createPresenceStateDerivation,
  createDrStore,
  createUserId,
  defaultUserPreferences,
  getUserPreferences,
  InstancePresenceRecordType,
  react,
  SerializedSchema,
  setUserPreferences,
  UserRecordType,
  DrAnyShapeUtilConstructor,
  DrInstancePresence,
  DrRecord,
  DrStore,
  DrStoreWithStatus,
  type DrUser,
} from '@ibodr/draw';
import { YKeyValue } from 'y-utility/y-keyvalue';
import * as Y from 'yjs';
import { boardAssetUtils } from '../assets/boardAssetUtils';
import { createAssetTokenHolder, myAssetStore } from '../features/imageStore';
import { boardStoreShapeUtils } from '../shapes/boardShapeUtils';
import { commentCustomRecords } from '../comments/commentRecords';
import { putCachedBoardDoc } from '../utils/boardDocCache';
import { reportBoardProblem } from '../utils/boardProblem';
import { hydrateBoardStoreFromYjs } from '../utils/hydrateBoardStoreFromYjs';
import {
  deleteYjsRecordFully,
  isDocumentRecord,
  normalizeRecordForYjsPersistence,
  shouldKeepBoardDocumentRemovals,
} from '../utils/yjsStoreRecords';
import { BOARD_SCHEMA_VERSION } from '../utils/yjsConstants';
import { generateUserColor } from '../utils/userColor';
import type { BoardBackgroundColorId, BoardBackgroundPattern } from '../config';
import { parseBoardBackgroundFromYMap, type BoardBackgroundState } from '../utils/boardBackground';
import i18n from 'i18next';

type UseYjsStoreArgs = Partial<{
  hostUrl: string;
  ydocId: string;
  storageToken: string;
  shapeUtils: DrAnyShapeUtilConstructor[];
  token: string; // токен для asset store
  /** Бинарный Y.Doc из БД — применяется до подключения к Hocuspocus */
  initialYjsUpdate?: Uint8Array;
  /** Только локальный просмотр дампа: без WebSocket (DEV) */
  localYjsPreview?: boolean;
  /** Идентификатор доски в UI — ключ клиентского кэша */
  cacheBoardId?: string;
  cacheUserId?: string;
  /** Кабинет на паузе — доска только для просмотра, переключатель паузы доски скрыт */
  forceReadonly?: boolean;
}>;

type ConnectionStatus = 'online' | 'offline';

type StoreWithStatusExt = {
  status: DrStoreWithStatus['status'];
  store?: DrStore;
  error?: Error;
  connectionStatus?: ConnectionStatus;
};

/** Координаты камеры (viewport) для персиста — x, y, zoom (z) */
export type CameraState = { x: number; y: number; z: number };

export type ExtendedStoreStatus = {
  store: DrStore;
  status: DrStoreWithStatus['status'];
  error?: Error;
  connectionStatus?: ConnectionStatus;
  isReadonly: boolean;
  forceReadonly: boolean;
  toggleReadonly: () => void;
  /** ID своего presence (для фильтрации в списке коллабораторов). null до первой синхронизации. */
  myPresenceId: string | null;
  /** Последняя сохранённая камера текущего пользователя для этой доски (из Yjs meta) */
  getUserCamera: () => CameraState | undefined;
  /** Сохранить камеру текущего пользователя в Yjs meta (синхронизируется через Hocuspocus) */
  setUserCamera: (camera: CameraState) => void;
  /** Y.Map для хранения текущей страницы PDF по ключу `${shapeId}:${userId}` */
  pdfPagesMap: Y.Map<number>;
  /** Y.Map для синхронного воспроизведения аудио: `${shapeId}:playing|time|ts` → number */
  audioSyncMap: Y.Map<number>;
  /** Y.Map отметок прочтения тредов комментариев: ключ `${threadId}:${userId}` → timestamp */
  commentReadsMap: Y.Map<number>;
  /** Общий фон доски: type — паттерн, color — preset цвета */
  boardBackgroundMap: Y.Map<string>;
  getBoardBackground: () => BoardBackgroundState;
  setBoardBackgroundType: (type: BoardBackgroundPattern) => void;
  setBoardBackgroundColor: (color: BoardBackgroundColorId) => void;
  /** Hocuspocus-провайдер (awareness — эфемерное состояние, не в персисте Y.Doc) */
  provider: HocuspocusProvider;
  /** Токен для доступа к файлам */
  token: string;
};

type PendingChanges = {
  added: Record<string, DrRecord>;
  updated: Record<string, DrRecord>;
  removed: Record<string, DrRecord>;
};

/**
 * В tldraw тип changes иногда уезжает в unknown (зависит от версии/сборки),
 * поэтому описываем минимально нужную форму и приводим к ней.
 */
type DrStoreChanges = {
  added: Record<string, DrRecord>;
  updated: Record<string, [DrRecord, DrRecord]>;
  removed: Record<string, DrRecord>;
};

const FLUSH_MS = 50;
const CACHE_PERSIST_MS = 2_000;

/**
 * Throttle для awareness/presence (курсоры / presence).
 * 80ms ≈ 12.5Hz — плавно, но без спама.
 */
const PRESENCE_FLUSH_MS = 80;

/** =========================
 * Provider singleton registry
 * ========================= */
type ProviderKey = string;

type SharedEntry = {
  key: ProviderKey;
  refs: number;
  provider: HocuspocusProvider;
  yDoc: Y.Doc;
  yStore: YKeyValue<DrRecord>;
  meta: Y.Map<SerializedSchema | string>;
  readonlyMap: Y.Map<boolean>;
  /** Камеры по userId — каждый пользователь хранит свою последнюю позицию камеры (синхронизируется с сервером) */
  userCamerasMap: Y.Map<CameraState>;
  /** Текущие страницы PDF: ключ — `${shapeId}:${userId}`, значение — номер страницы */
  pdfPagesMap: Y.Map<number>;
  /** Синхронное воспроизведение аудио: `${shapeId}:playing|time|ts` → number */
  audioSyncMap: Y.Map<number>;
  /** Отметки прочтения тредов комментариев: ключ `${threadId}:${userId}` → timestamp последнего прочтения */
  commentReadsMap: Y.Map<number>;
  /** Общий фон доски (паттерн и цвет), синхронизируется между участниками */
  boardBackgroundMap: Y.Map<string>;
  /** Документ из Yjs уже загружен в store — повторный loadSnapshot сбрасывает выделение. */
  yjsDocumentHydrated: boolean;
  /** Какой именно store получил снимок. Новый store после ремаунта нужно гидрировать заново. */
  hydratedStore: DrStore | null;
  storageToken: string;
  releaseTimer: number | null;
  /** Одно восстановление на отклонённый content_token, общее для всех потребителей сокета. */
  tokenRecovery: CollabRecovery | null;
  /** Токен последней попытки авторизации может отличаться от текущего значения из props. */
  attemptedToken: string;
  authFailureNotified: boolean;
};

const shared = new Map<ProviderKey, SharedEntry>();

function makeKey(hostUrl: string, ydocId: string) {
  return `${hostUrl}__${ydocId}`;
}

function getOrCreateShared(
  hostUrl: string,
  ydocId: string,
  storageToken: string,
  initialYjsUpdate?: Uint8Array,
): SharedEntry {
  const key = makeKey(hostUrl, ydocId);
  const existing = shared.get(key);

  if (existing) {
    existing.refs += 1;
    if (storageToken) existing.storageToken = storageToken;

    if (existing.releaseTimer != null) {
      clearTimeout(existing.releaseTimer);
      existing.releaseTimer = null;
    }

    return existing;
  }

  const yDoc = new Y.Doc({ gc: true });

  if (initialYjsUpdate?.length) {
    Y.applyUpdate(yDoc, initialYjsUpdate);
  }
  const yArr = yDoc.getArray<{ key: string; val: DrRecord }>(`tl_${ydocId}`);
  const yStore = new YKeyValue<DrRecord>(yArr);

  const meta = yDoc.getMap<SerializedSchema | string>('meta');

  const readonlyMap = yDoc.getMap<boolean>('readonly');
  const userCamerasMap = yDoc.getMap<CameraState>('userCameras');
  const pdfPagesMap = yDoc.getMap<number>('pdfPages');
  const audioSyncMap = yDoc.getMap<number>('audioSync');
  const commentReadsMap = yDoc.getMap<number>('commentReads');
  const boardBackgroundMap = yDoc.getMap<string>('boardBackground');

  const entry: SharedEntry = {
    key,
    refs: 1,
    provider: null as unknown as HocuspocusProvider,
    yDoc,
    yStore,
    meta,
    readonlyMap,
    userCamerasMap,
    pdfPagesMap,
    audioSyncMap,
    commentReadsMap,
    boardBackgroundMap,
    yjsDocumentHydrated: false,
    hydratedStore: null,
    storageToken,
    releaseTimer: null,
    tokenRecovery: null,
    attemptedToken: storageToken,
    authFailureNotified: false,
  };

  const websocketProvider = new HocuspocusProviderWebsocket({
    url: hostUrl,
    autoConnect: false,
  });

  entry.provider = new HocuspocusProvider({
    name: ydocId,
    document: yDoc,
    token: () => {
      entry.attemptedToken = entry.storageToken;
      return entry.attemptedToken;
    },
    forceSyncInterval: 20_000,
    // v4: клиент и сервер выкатываются вместе. Нужен, чтобы два провайдера
    // с одним document name могли жить на одном WebSocket (иначе attach() бросит).
    sessionAwareness: true,
    websocketProvider,
  });

  shared.set(key, entry);

  return entry;
}

function connectSharedProvider(provider: HocuspocusProvider) {
  provider.attach();
  const socket = provider.configuration.websocketProvider;
  // Повторный connect отменяет выполняющуюся попытку Hocuspocus.
  if (!socket.shouldConnect && socket.status === WebSocketStatus.Disconnected) {
    void socket.connect();
  }
}

function releaseShared(entry: SharedEntry) {
  entry.refs = Math.max(0, entry.refs - 1);

  if (entry.refs > 0) return;

  // debounce — чтобы StrictMode mount->cleanup->mount не рвал коннект
  entry.releaseTimer = window.setTimeout(() => {
    entry.releaseTimer = null;

    if (entry.refs > 0) return;

    try {
      entry.provider.detach();
    } catch {
      // ignore
    }

    try {
      entry.provider.destroy();
    } catch {
      // ignore
    }

    try {
      entry.provider.configuration.websocketProvider.destroy();
    } catch {
      // ignore
    }

    shared.delete(entry.key);
  }, 250);
}

/** =========================
 * Hook
 * ========================= */
export function useYjsStore({
  ydocId = '',
  storageToken = '',
  hostUrl = import.meta.env.VITE_SERVER_URL_HOCUS ?? 'wss://hocus.sovlium.ru',
  shapeUtils = [],
  token,
  initialYjsUpdate,
  localYjsPreview = false,
  cacheBoardId,
  cacheUserId,
  forceReadonly = false,
}: UseYjsStoreArgs): ExtendedStoreStatus {
  const { data: currentUser } = useCurrentUser();
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;

  const tokenHolderRef = useRef(createAssetTokenHolder(token ?? ''));
  if (token) tokenHolderRef.current.set(token);

  /** DrStore должен быть ОДИН и всегда один и тот же */
  const [store] = useState(() => {
    return createDrStore({
      shapeUtils: [...boardStoreShapeUtils, ...shapeUtils],
      assetUtils: [...boardAssetUtils],
      records: commentCustomRecords,
      assets: myAssetStore(tokenHolderRef.current),
    });
  });

  const [serverReadonly, setServerReadonly] = useState(false);
  const [localReadonly, setLocalReadonly] = useState(false);

  const [storeWithStatus, setStoreWithStatus] = useState<StoreWithStatusExt>(() => ({
    status: 'loading',
    store,
    connectionStatus: 'offline',
  }));

  const [myPresenceId, setMyPresenceId] = useState<string | null>(null);

  /** batching store -> yjs */
  const pendingChangesRef = useRef<PendingChanges | null>(null);
  const flushTimeoutRef = useRef<number | null>(null);

  const sharedEntry = useMemo(() => {
    return getOrCreateShared(hostUrl, ydocId, storageToken, initialYjsUpdate);
    // storageToken не в зависимостях: ключ shared entry — host+ydocId, токен подставляем в эффекте.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hostUrl, ydocId, initialYjsUpdate]);

  const {
    provider,
    yDoc,
    yStore,
    meta,
    readonlyMap,
    userCamerasMap,
    pdfPagesMap,
    audioSyncMap,
    commentReadsMap,
    boardBackgroundMap,
  } = sharedEntry;

  useLayoutEffect(() => {
    if (storageToken) sharedEntry.storageToken = storageToken;

    const hasLocalYjsData = Boolean(initialYjsUpdate?.length) || yStore.yarray.length > 0;

    // Не сбрасываем в loading, если провайдер уже синхронизирован (ремаунт/PiP)
    // или уже показали содержимое из клиентского кэша.
    if (provider.synced) {
      // статус выставит handleSynced ниже
    } else if (sharedEntry.yjsDocumentHydrated || hasLocalYjsData) {
      setStoreWithStatus((prev) => ({
        ...prev,
        status: 'synced-local',
        store,
        connectionStatus: 'offline',
      }));
    } else {
      setStoreWithStatus((prev) => ({ ...prev, status: 'loading', store }));
    }

    // ВАЖНО: attach тут, а detach — ТОЛЬКО в releaseShared (когда refs = 0).
    // Иначе при 2 потребителях или StrictMode будет "чужой" cleanup ронять сокет.
    // Без token не коннектимся — иначе Hocuspocus получит пустой auth.
    if (!localYjsPreview && sharedEntry.storageToken) {
      connectSharedProvider(provider);
    }

    const unsubs: Array<() => void> = [];

    const flushPendingChanges = (reason: 'change' | 'unmount' = 'change') => {
      const pending = pendingChangesRef.current;
      if (!pending) return;

      if (reason === 'unmount') {
        const removed = Object.values(pending.removed).filter((record) =>
          isDocumentRecord(store, record),
        );
        const live = store.allRecords().filter((record) => isDocumentRecord(store, record)).length;
        // Пачка при размонтировании — не очистка доски: её пишет таймер, пока редактор жив.
        if (
          !shouldKeepBoardDocumentRemovals({
            reason,
            removedCount: removed.length,
            liveCount: live,
          })
        ) {
          for (const record of removed) delete pending.removed[record.id];
        }
      }

      if (
        Object.keys(pending.added).length === 0 &&
        Object.keys(pending.updated).length === 0 &&
        Object.keys(pending.removed).length === 0
      ) {
        pendingChangesRef.current = null;
        return;
      }

      pendingChangesRef.current = null;

      yDoc.transact(() => {
        Object.values(pending.added).forEach((r) => {
          if (isDocumentRecord(store, r)) yStore.set(r.id, normalizeRecordForYjsPersistence(r));
        });
        Object.values(pending.updated).forEach((r) => {
          if (isDocumentRecord(store, r)) yStore.set(r.id, normalizeRecordForYjsPersistence(r));
        });
        Object.values(pending.removed).forEach((r) => {
          if (!isDocumentRecord(store, r)) return;
          deleteYjsRecordFully(yStore, r.id);
        });
      }, 'user');
    };

    const scheduleFlush = () => {
      if (flushTimeoutRef.current != null) return;

      flushTimeoutRef.current = window.setTimeout(() => {
        flushTimeoutRef.current = null;
        flushPendingChanges();
      }, FLUSH_MS);
    };

    const reportAuthFailure = (reason: string) => {
      const error = reportBoardProblem('yjs-auth', `Authentication failed: ${reason}`, {
        ydocId,
        reason,
      });
      setStoreWithStatus({
        status: 'error',
        store,
        error,
        connectionStatus: 'offline',
      });
    };

    let disposed = false;
    const handleAuthFailed = ({ reason }: onAuthenticationFailedParameters) => {
      const failedToken = sharedEntry.attemptedToken;
      const socket = provider.configuration.websocketProvider;
      if (failedToken !== sharedEntry.storageToken) {
        // Токен сменился, пока ждали ответ. При refresh переподключение уже запланировано.
        if (!sharedEntry.tokenRecovery) void provider.sendToken();
        return;
      }

      // Новый токен тоже отклонён. Не запускаем цепочку refresh до успешного authenticated.
      const retryDenied =
        sharedEntry.tokenRecovery && sharedEntry.tokenRecovery.token !== failedToken;
      if (retryDenied || !isRecoverableCollabAuthReason(reason)) {
        socket.disconnect();
        reportAuthFailure(reason);
        return;
      }
      // Повторный mount эффекта не должен оставлять сокет с тем же токеном.
      socket.disconnect();
      sharedEntry.tokenRecovery = shareCollabRecovery(sharedEntry.tokenRecovery, failedToken, () =>
        recoverCollabSocket({
          socket,
          rejectedToken: failedToken,
          ydocId,
          queryClient,
          applyToken: (token) => {
            sharedEntry.storageToken = token;
          },
          shouldReconnect: () => sharedEntry.refs > 0,
        }),
      );

      const recovery = sharedEntry.tokenRecovery;
      void recovery.promise.then(
        (outcome) => {
          if (disposed || sharedEntry.tokenRecovery !== recovery) return;
          if (outcome === 'refreshed') {
            sharedEntry.authFailureNotified = false;
            return;
          }
          if (outcome === 'cancelled') return;

          reportAuthFailure(reason);
          if (sharedEntry.authFailureNotified) return;
          sharedEntry.authFailureNotified = true;
          toast(i18n.t('toast.collabAccessError', { ns: 'board' }));
        },
        () => {
          if (disposed || sharedEntry.tokenRecovery !== recovery) return;
          sharedEntry.tokenRecovery = null;
          reportAuthFailure('Socket reconnect failed');
        },
      );
    };

    const handleAuthenticated = ({ scope }: onAuthenticatedParameters) => {
      sharedEntry.tokenRecovery = null;
      sharedEntry.authFailureNotified = false;
      setServerReadonly(scope === 'readonly');
    };

    provider.on('authenticationFailed', handleAuthFailed);
    provider.on('authenticated', handleAuthenticated);

    const handleStatus = ({ status }: onStatusParameters) => {
      if (status === WebSocketStatus.Disconnected) {
        setStoreWithStatus((prev) => ({ ...prev, connectionStatus: 'offline' }));
      }

      if (status === WebSocketStatus.Connected) {
        setStoreWithStatus((prev) => ({ ...prev, connectionStatus: 'online' }));
      }
    };

    provider.on('status', handleStatus);
    unsubs.push(() => provider.off('status', handleStatus));

    /**
     * `synced` может прийти несколько раз (реконнект). Слушатели вешаем один раз на mount
     * effect'а; документ из Yjs гидрируем один раз на SharedEntry (повторный loadSnapshot
     * сбрасывает локальное выделение).
     */
    let syncListenersBound = false;

    const cleanupStaleOwnPresenceRecords = (
      presenceId: DrInstancePresence['id'],
      drawUserId?: DrUser['id'],
    ) => {
      const backendId = currentUserRef.current?.id;

      const all = store
        .allRecords()
        .filter((r): r is DrInstancePresence => r.typeName === 'instance_presence');

      const stale = all.filter((p) => {
        if (p.id === presenceId) return false;
        if (drawUserId && p.userId === drawUserId) return true;

        if (backendId == null) return false;

        const bid = String(backendId);
        const m = p.meta as Record<string, unknown> | undefined;
        if (!m || typeof m !== 'object') return false;
        const pbid = m.backendUserId;
        return pbid === bid || pbid === backendId;
      });

      if (stale.length === 0) return;

      store.mergeRemoteChanges(() => {
        store.remove(stale.map((p) => p.id));
      });
    };

    const handleSynced = ({ state }: onSyncedParameters) => {
      if (!state) return;

      const awarenessEarly = provider.awareness;
      if (awarenessEarly) {
        const yClientId = awarenessEarly.clientID.toString();
        const drawUserId = createUserId(yClientId);
        const presenceId = InstancePresenceRecordType.createId(yClientId);
        setMyPresenceId(presenceId);
        cleanupStaleOwnPresenceRecords(presenceId, drawUserId);
      }

      if (syncListenersBound) {
        setStoreWithStatus((prev) => ({
          ...prev,
          status: provider.synced || localYjsPreview ? 'synced-remote' : 'synced-local',
          connectionStatus: provider.synced ? 'online' : 'offline',
        }));
        return;
      }

      syncListenersBound = true;

      /** Раньше таймер жил в Y.Map `timer` и попадал в персист документа; теперь только awareness — чистим наследие */
      yDoc.transact(() => {
        const legacyTimer = yDoc.getMap('timer');
        if (legacyTimer.size > 0) legacyTimer.clear();
      }, 'timer-legacy-remove');

      /** 1) store -> yjs (батчинг) */
      unsubs.push(
        store.listen(
          ({ changes }) => {
            if (!pendingChangesRef.current) {
              pendingChangesRef.current = { added: {}, updated: {}, removed: {} };
            }

            const pending = pendingChangesRef.current;
            const typedChanges = changes as unknown as DrStoreChanges;

            Object.values(typedChanges.added).forEach((r) => {
              if (!isDocumentRecord(store, r)) return;
              pending.added[r.id] = r;
              delete pending.removed[r.id];
            });

            Object.values(typedChanges.updated).forEach(([, r]) => {
              if (!isDocumentRecord(store, r)) return;
              pending.updated[r.id] = r;
            });

            Object.values(typedChanges.removed).forEach((r) => {
              if (!isDocumentRecord(store, r)) return;
              delete pending.added[r.id];
              delete pending.updated[r.id];
              pending.removed[r.id] = r;
            });

            if (
              Object.keys(pending.added).length === 0 &&
              Object.keys(pending.updated).length === 0 &&
              Object.keys(pending.removed).length === 0
            ) {
              return;
            }

            scheduleFlush();
          },
          { scope: 'document', source: 'user' },
        ),
      );

      /** 2) yjs -> store */
      const handleChange = (
        changes: Map<
          string,
          | { action: 'delete'; oldValue: DrRecord }
          | { action: 'update'; oldValue: DrRecord; newValue: DrRecord }
          | { action: 'add'; newValue: DrRecord }
        >,
        transaction: Y.Transaction,
      ) => {
        /**
         * ВАЖНО (фикс readonly):
         * Не фильтруем по transaction.local — сетевые апдейты могут применяться "локально"
         * в Y.Doc. Нам нужно отсечь только эхо своих store->yjs транзакций.
         */
        if (transaction.origin === 'user') return;

        const toRemove: DrRecord['id'][] = [];
        const toPut: DrRecord[] = [];

        changes.forEach((change, id) => {
          if (change.action === 'delete') {
            if (isDocumentRecord(store, change.oldValue)) {
              toRemove.push(id as DrRecord['id']);
            }
          } else {
            const record = yStore.get(id);
            if (record && isDocumentRecord(store, record)) toPut.push(record);
          }
        });

        store.mergeRemoteChanges(() => {
          if (toRemove.length) store.remove(toRemove);
          if (toPut.length) store.put(toPut);
        });
      };

      yStore.on('change', handleChange);
      unsubs.push(() => yStore.off('change', handleChange));

      /** 3) readonly (shared map) */
      const getReadonlyValue = () => readonlyMap.get('isReadonly') ?? false;
      const handleReadonlyChange = () => setLocalReadonly(getReadonlyValue());

      readonlyMap.observe(handleReadonlyChange);
      unsubs.push(() => readonlyMap.unobserve(handleReadonlyChange));
      setLocalReadonly(getReadonlyValue());

      /** 4) awareness/presence */
      const awareness = provider.awareness;

      if (awareness) {
        const yClientId = awareness.clientID.toString();
        const drawUserId = createUserId(yClientId);
        const userName =
          currentUserRef.current?.display_name?.trim() || defaultUserPreferences.name;
        const userColor = generateUserColor(currentUserRef.current?.id?.toString() || yClientId);

        // id здесь сырой: с 0.2.7 getRecordId() сам добавляет префикс `user:`.
        // Если положить уже готовый drawUserId, свой presence не совпадёт с текущим
        // пользователем и доска нарисует собственный курсор.
        setUserPreferences({ id: yClientId, name: userName, color: userColor });

        const $boardUser = computed<DrUser | null>('boardUser', () => {
          const prefs = getUserPreferences();
          const name =
            currentUserRef.current?.display_name?.trim() ||
            prefs.name ||
            defaultUserPreferences.name;
          const color = generateUserColor(currentUserRef.current?.id?.toString() || yClientId);
          return UserRecordType.create({
            id: drawUserId,
            name,
            color,
          });
        });

        const presenceId = InstancePresenceRecordType.createId(yClientId);
        setMyPresenceId(presenceId);
        cleanupStaleOwnPresenceRecords(presenceId, drawUserId);
        const presenceDerivation = createPresenceStateDerivation($boardUser, {
          instanceId: presenceId,
        })(store);

        // ==== LOCAL presence batching (throttle + last-value-wins) ====
        let presenceTimer: number | null = null;
        let pendingPresence: DrInstancePresence | null = null;

        const enrichPresenceWithBackendId = (p: DrInstancePresence): DrInstancePresence => {
          const backendId = currentUserRef.current?.id;
          if (backendId == null) return p;
          return {
            ...p,
            meta: { ...(p.meta ?? {}), backendUserId: String(backendId) },
          };
        };

        const putLocalPresence = (presence: DrInstancePresence) => {
          // Presence — не правка доски. Иначе вход и обновление курсора становятся шагом Undo:
          // откат снимает аватар, а следующая рассылка presence тут же возвращает его.
          store.mergeRemoteChanges(() => {
            store.put([presence]);
          });
        };

        const flushPresence = () => {
          presenceTimer = null;

          if (!pendingPresence) return;

          const presenceToSend = enrichPresenceWithBackendId(pendingPresence);
          awareness.setLocalStateField('presence', presenceToSend);
          putLocalPresence(presenceToSend);
          pendingPresence = null;
        };

        const schedulePresence = (next: DrInstancePresence | null | undefined) => {
          if (!next) return;

          pendingPresence = next;

          if (presenceTimer != null) return;

          presenceTimer = window.setTimeout(() => {
            flushPresence();
          }, PRESENCE_FLUSH_MS);
        };

        // initial push (сразу, чтобы другие сразу увидели и свой аватар был в store)
        const initialPresence = presenceDerivation.get();
        if (initialPresence) {
          const initialEnriched = enrichPresenceWithBackendId(initialPresence);
          awareness.setLocalStateField('presence', initialEnriched);
          putLocalPresence(initialEnriched);
        }

        // Повторная отправка presence через 2 с (когда currentUser уже мог подгрузиться), чтобы у других отображалась аватарка
        const retryPresenceTimer = window.setTimeout(() => {
          const p = presenceDerivation.get();
          if (p) {
            const enriched = enrichPresenceWithBackendId(p);
            awareness.setLocalStateField('presence', enriched);
            putLocalPresence(enriched);
          }
        }, 2000);
        unsubs.push(() => clearTimeout(retryPresenceTimer));

        // подписка на изменения presence в store
        unsubs.push(
          react('when presence changes', () => {
            const presence = presenceDerivation.get();
            schedulePresence(presence);
          }),
        );

        // cleanup local presence batching
        unsubs.push(() => {
          if (presenceTimer != null) clearTimeout(presenceTimer);
          presenceTimer = null;
          pendingPresence = null;
        });

        // ==== REMOTE presence batching (raf) ====
        type PresenceState = { presence?: DrInstancePresence };
        type AwarenessChange = { added: number[]; updated: number[]; removed: number[] };

        let rafId: number | null = null;

        const pendingRemote = {
          toPut: new Map<string, DrInstancePresence>(),
          toRemove: new Set<string>(),
        };

        const flushRemotePresence = () => {
          rafId = null;

          const toRemove = Array.from(pendingRemote.toRemove) as DrInstancePresence['id'][];
          const toPut = Array.from(pendingRemote.toPut.values());

          pendingRemote.toPut.clear();
          pendingRemote.toRemove.clear();

          if (!toRemove.length && !toPut.length) return;

          store.mergeRemoteChanges(() => {
            if (toRemove.length) store.remove(toRemove);
            if (toPut.length) store.put(toPut);
          });
        };

        const scheduleFlushRemote = () => {
          if (rafId != null) return;
          rafId = requestAnimationFrame(flushRemotePresence);
        };

        const prunePresencesNotInAwareness = () => {
          const states = awareness.getStates() as Map<number, PresenceState>;
          if (states.size === 0) return;

          const live = new Set<string>([presenceId]);
          for (const state of states.values()) {
            const id = state?.presence?.id;
            if (id) live.add(id);
          }

          const staleIds: DrInstancePresence['id'][] = [];
          for (const record of store.allRecords()) {
            if (record.typeName !== 'instance_presence') continue;
            if (!live.has(record.id)) staleIds.push(record.id as DrInstancePresence['id']);
          }
          if (staleIds.length === 0) return;

          store.mergeRemoteChanges(() => {
            store.remove(staleIds);
          });
        };

        const onAwarenessChange = ({ added, updated, removed }: AwarenessChange) => {
          const states = awareness.getStates() as Map<number, PresenceState>;

          for (const clientId of [...added, ...updated]) {
            if (clientId.toString() === yClientId) continue;

            const st = states.get(clientId);
            const remotePresence = st?.presence;

            if (
              remotePresence &&
              remotePresence.id !== presenceId &&
              remotePresence.userId !== drawUserId
            ) {
              pendingRemote.toPut.set(remotePresence.id, remotePresence);
              pendingRemote.toRemove.delete(remotePresence.id);
            }
          }

          for (const clientId of removed) {
            const id = InstancePresenceRecordType.createId(clientId.toString());
            pendingRemote.toRemove.add(id);
            pendingRemote.toPut.delete(id);
          }

          scheduleFlushRemote();
          if (added.length > 0 || removed.length > 0) prunePresencesNotInAwareness();
        };

        awareness.on('change', onAwarenessChange);
        prunePresencesNotInAwareness();
        unsubs.push(() => awareness.off('change', onAwarenessChange));

        unsubs.push(() => {
          if (rafId != null) cancelAnimationFrame(rafId);
          rafId = null;

          pendingRemote.toPut.clear();
          pendingRemote.toRemove.clear();
        });
      }

      /** 5) initial seed / migrate (один раз на этот store — повторный loadSnapshot сбрасывает выделение) */
      if (sharedEntry.hydratedStore !== store) {
        try {
          const result = hydrateBoardStoreFromYjs({
            store,
            yDoc,
            yStore,
            meta,
            ydocId,
            seedIfEmpty: !sharedEntry.yjsDocumentHydrated,
          });

          if (typeof result === 'object' && result.type === 'migration-error') {
            const problem = reportBoardProblem('yjs-hydrate', 'Schema migration failed', {
              reason: result.reason,
              legacy: result.legacy,
              source: 'sync',
            });
            setStoreWithStatus({
              status: 'error',
              store,
              error: problem,
              connectionStatus: 'offline',
            });
            return;
          }
          sharedEntry.hydratedStore = store;
          sharedEntry.yjsDocumentHydrated = true;
        } catch (error) {
          const problem = reportBoardProblem('yjs-hydrate', error, { ydocId, source: 'sync' });
          setStoreWithStatus({
            status: 'error',
            store,
            error: problem,
            connectionStatus: 'offline',
          });
          return;
        }
      }

      setStoreWithStatus({
        store,
        status: provider.synced || localYjsPreview ? 'synced-remote' : 'synced-local',
        connectionStatus: provider.synced ? 'online' : 'offline',
      });

      persistBoardDoc();
    };

    const persistBoardDoc = () => {
      if (localYjsPreview || !cacheUserId || !cacheBoardId || !ydocId) return;
      if (!sharedEntry.yjsDocumentHydrated) return;

      const schemaVersion = String(meta.get('schemaVersion') ?? '');
      if (schemaVersion !== BOARD_SCHEMA_VERSION) return;

      const update = Y.encodeStateAsUpdate(yDoc);
      if (!update.length) return;

      void putCachedBoardDoc({
        userId: cacheUserId,
        boardId: cacheBoardId,
        ydocId,
        yjsUpdate: update,
        schemaVersion,
      });
    };

    let persistTimer: number | null = null;
    const schedulePersist = () => {
      if (persistTimer != null) return;
      persistTimer = window.setTimeout(() => {
        persistTimer = null;
        persistBoardDoc();
      }, CACHE_PERSIST_MS);
    };

    const flushPersist = () => {
      if (persistTimer != null) {
        window.clearTimeout(persistTimer);
        persistTimer = null;
      }
      persistBoardDoc();
    };

    const onYDocUpdate = () => schedulePersist();
    yDoc.on('update', onYDocUpdate);
    unsubs.push(() => yDoc.off('update', onYDocUpdate));

    const flushUserEditsThenPersist = () => {
      if (flushTimeoutRef.current != null) {
        clearTimeout(flushTimeoutRef.current);
        flushTimeoutRef.current = null;
      }
      // Вкладка ещё жива: очистка доски должна попасть в Y.Doc до перезагрузки.
      flushPendingChanges('change');
      flushPersist();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flushUserEditsThenPersist();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', flushUserEditsThenPersist);
    unsubs.push(() => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', flushUserEditsThenPersist);
      flushPersist();
    });

    provider.on('synced', handleSynced);
    unsubs.push(() => provider.off('synced', handleSynced));

    const hydrateFromCache = () => {
      if (sharedEntry.yjsDocumentHydrated) return true;
      if (!hasLocalYjsData) return false;

      try {
        const result = hydrateBoardStoreFromYjs({
          store,
          yDoc,
          yStore,
          meta,
          ydocId,
          seedIfEmpty: false,
        });
        if (result !== 'hydrated') return false;
        sharedEntry.hydratedStore = store;
        sharedEntry.yjsDocumentHydrated = true;
        return true;
      } catch (error) {
        reportBoardProblem('yjs-hydrate', error, { ydocId, source: 'cache' });
        return false;
      }
    };

    // Локальный дамп Y.Doc из БД — гидрация без Hocuspocus.
    if (localYjsPreview) {
      handleSynced({ state: true });
    } else if (provider.synced) {
      // При ремаунте (PiP / смена фокуса) провайдер может быть уже синхронизирован.
      handleSynced({ state: true });
    } else if (hydrateFromCache()) {
      // Кэш: показываем канвас сразу и вешаем слушатели до attach, чтобы не потерять remote updates.
      handleSynced({ state: true });
    }

    return () => {
      disposed = true;
      // Сначала дописываем pending в Y.Doc — иначе локальные удаления (ластик)
      // остаются только в store и не уходят в Hocuspocus.
      // Пачку «сняли весь документ» при размонтировании не пишем: это не очистка доски.
      if (flushTimeoutRef.current != null) {
        clearTimeout(flushTimeoutRef.current);
        flushTimeoutRef.current = null;
      }
      flushPendingChanges('unmount');

      unsubs.forEach((fn) => fn());

      provider.off('authenticationFailed', handleAuthFailed);
      provider.off('authenticated', handleAuthenticated);

      // ВАЖНО: НЕТ provider.detach() здесь!
      // detach/destroy делаем только когда refs упадет в 0 (releaseShared).
      releaseShared(sharedEntry);
    };
    // storageToken подставляем в отдельном эффекте — иначе весь sync-слой пересоздаётся.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    provider,
    yDoc,
    yStore,
    meta,
    readonlyMap,
    store,
    sharedEntry,
    localYjsPreview,
    ydocId,
    cacheBoardId,
    cacheUserId,
    initialYjsUpdate,
  ]);

  useLayoutEffect(() => {
    if (!storageToken || localYjsPreview) return;
    sharedEntry.storageToken = storageToken;
    connectSharedProvider(provider);
  }, [storageToken, sharedEntry, provider, localYjsPreview]);

  function toggleReadonly() {
    if (forceReadonly) return;
    const newReadonly = !(readonlyMap.get('isReadonly') ?? false);
    setLocalReadonly(newReadonly);

    yDoc.transact(() => {
      readonlyMap.set('isReadonly', newReadonly);
    }, 'readonly-toggle');

    toast.success(
      i18n.t(newReadonly ? 'toast.boardLocked' : 'toast.boardUnlocked', { ns: 'board' }),
    );
  }

  function getUserCamera(): CameraState | undefined {
    const id = currentUser?.id?.toString();
    if (!id) return undefined;
    const v = userCamerasMap.get(id);
    if (typeof v !== 'object' || !v || !('x' in v) || !('y' in v) || !('z' in v)) return undefined;
    return v as CameraState;
  }

  function setUserCamera(camera: CameraState) {
    const id = currentUser?.id?.toString();
    if (!id) return;
    yDoc.transact(() => {
      userCamerasMap.set(id, camera);
    }, 'user-camera');
  }

  const getBoardBackground = useCallback((): BoardBackgroundState => {
    return parseBoardBackgroundFromYMap(boardBackgroundMap);
  }, [boardBackgroundMap]);

  const setBoardBackgroundType = useCallback(
    (type: BoardBackgroundPattern) => {
      yDoc.transact(() => {
        boardBackgroundMap.set('type', type);
      }, 'board-background');
    },
    [yDoc, boardBackgroundMap],
  );

  const setBoardBackgroundColor = useCallback(
    (color: BoardBackgroundColorId) => {
      yDoc.transact(() => {
        boardBackgroundMap.set('color', color);
      }, 'board-background');
    },
    [yDoc, boardBackgroundMap],
  );

  const finalIsReadonly = forceReadonly || serverReadonly || localReadonly;

  return {
    store,
    status: storeWithStatus.status,
    error: storeWithStatus.error,
    connectionStatus: storeWithStatus.connectionStatus,

    toggleReadonly,
    isReadonly: finalIsReadonly,
    forceReadonly,

    myPresenceId,
    getUserCamera,
    setUserCamera,

    pdfPagesMap,
    audioSyncMap,
    commentReadsMap,
    boardBackgroundMap,
    getBoardBackground,
    setBoardBackgroundType,
    setBoardBackgroundColor,
    provider,
    token: token ?? '',
  };
}
