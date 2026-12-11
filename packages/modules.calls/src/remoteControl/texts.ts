/**
 * Interface texts of remote control, in one place: the call window, the
 * floating share toolbar and the viewer banner say the same thing the same way.
 */

import type { HostEndReason } from './hostSession';
import type { ViewerNotice } from './viewerSession';

/** Why control cannot be handed over right now. */
export type HostBlocker =
  /** Not the desktop app. */
  | 'desktop'
  /** The shell has no input injection on this OS. */
  | 'unsupported'
  /** macOS Accessibility permission is missing. */
  | 'permission'
  /** Nothing is shared. */
  | 'share'
  /** A window is shared, not a whole screen. */
  | 'window'
  /** The shared display could not be told apart from another one. */
  | 'display-unknown'
  /** The native module cannot click on the shared display. */
  | 'display-unreachable';

export const DESKTOP_DOWNLOAD_URL = 'https://sovlium.ru/desktop';

export const TEXT = {
  action: 'Передать управление',
  takeBack: 'Забрать управление',
  pause: 'Пауза',
  resume: 'Продолжить',
  cancel: 'Отмена',
  close: 'Закрыть',
  allow: 'Разрешить',
  decline: 'Отклонить',
  openSettings: 'Открыть настройки',
  chooseScreen: 'Выбрать экран',
  download: 'Скачать приложение',
  finish: 'Завершить управление',
  request: 'Запросить управление',
  actionToTutor: 'Передать управление репетитору',
  needsDesktop:
    'Управление этим компьютером появится, когда его передадут из приложения sovlium: весь экран, затем «Передать управление».',

  checking: 'Проверяем доступ…',
  chooseTitle: 'Кому передать управление?',
  noPeople: 'В звонке пока нет других участников',
  back: 'Назад',
  current: 'Управляет сейчас',
  choose: 'Выбрать',
  windowsNote:
    'Окна, запущенные от имени администратора, и запросы Windows на подтверждение участнику недоступны.',

  activeTitle: 'Управление компьютером передано',
  pausedTitle: 'Управление на паузе',
  connectingTitle: 'Передаём управление',
  quiet: 'Нет связи с участником',

  requestPending: 'Ждём ответа…',
  requestDenied: 'Запрос отклонён',
  viewerPaused: 'Управление приостановлено',
  viewerPausedByTutor: 'Репетитор остановил управление',
  viewerControllingTutor: 'Вы управляете компьютером репетитора',
  bannerDown: 'Переместить вниз',
  bannerUp: 'Переместить вверх',
} as const;

/** Who gets control, in the words of the sharer: a tutor hands it to a student. */
function peer(tutor: boolean): string {
  return tutor ? 'Ученик' : 'Репетитор';
}

/** Control is not limited to the sovlium window, and the sharer has to know that. */
export function confirmWarning(tutor: boolean): string {
  return `${peer(tutor)} сможет управлять мышью и клавиатурой этого компьютера: открывать программы и файлы, вводить текст. Управление действует, пока вы показываете экран. Забрать его можно в любой момент.`;
}

export function confirmTitle(name: string): string {
  return `Передать управление: ${name}?`;
}

export function controlledBy(name: string): string {
  return `Управляет: ${name}`;
}

export function waitingFor(name: string): string {
  return `Ждём участника: ${name}`;
}

export function asksForControl(name: string): string {
  return `${name} просит управление компьютером`;
}

export function stopShortcutHint(shortcut: string): string {
  return `Быстро забрать: ${shortcut}`;
}

export function viewerControlling(name: string): string {
  return `Вы управляете компьютером: ${name}`;
}

const BLOCKER_TEXT: Record<HostBlocker, { title: string; text: string }> = {
  desktop: {
    title: 'Нужно приложение sovlium',
    text: 'Передать управление компьютером можно только из приложения sovlium для macOS и Windows. Участнику приложение не нужно — он управляет из браузера.',
  },
  unsupported: {
    title: 'Управление недоступно',
    text: 'На этом компьютере sovlium не может передавать нажатия мыши и клавиатуры. Обновите приложение или напишите в поддержку.',
  },
  permission: {
    title: 'Разрешите управление компьютером',
    text: 'предоставьте sovlium доступ в разделе «Универсальный доступ» системных настроек. Если переключатель уже включён, полностью завершите sovlium через ⌘Q и откройте его из папки «Программы». Если запрос повторится, добавьте эту копию приложения в список заново.',
  },
  share: {
    title: 'Покажите весь экран',
    text: 'Участник управляет тем экраном, который вы показываете. Начните демонстрацию и выберите «Весь экран».',
  },
  window: {
    title: 'Покажите весь экран',
    text: 'Сейчас вы показываете одно окно. Управление работает только при демонстрации всего экрана.',
  },
  'display-unknown': {
    title: 'Не удалось определить экран',
    text: 'sovlium не может точно определить, какой экран вы показываете. Остановите демонстрацию и выберите экран заново.',
  },
  'display-unreachable': {
    title: 'Этим экраном управлять нельзя',
    text: 'Покажите основной экран. Чтобы управлять дополнительным, расположите его справа или снизу от основного в настройках macOS «Дисплеи».',
  },
};

export function blockerText(blocker: HostBlocker, tutor: boolean): { title: string; text: string } {
  const entry = BLOCKER_TEXT[blocker];
  if (blocker !== 'permission') return entry;
  return {
    title: entry.title,
    text: `Чтобы ${peer(tutor).toLowerCase()} мог управлять вашим компьютером, ${entry.text}`,
  };
}

/** Shown to the sharer when a session ends; `null` — nothing to say. */
export function hostEndText(reason: HostEndReason, name: string): string | null {
  switch (reason) {
    case 'revoked':
    case 'shortcut':
      return 'Вы забрали управление';
    case 'released':
      return `Участник завершил управление: ${name}`;
    case 'left':
      return `Управление завершено: ${name} больше не в звонке`;
    case 'unavailable':
      return 'Управление завершено: демонстрация экрана остановлена';
    case 'no-response':
      return `Не удалось передать управление: ${name} не отвечает. Попросите участника обновить страницу`;
    case 'timeout':
      return `Управление завершено: пропала связь с участником ${name}`;
    case 'system':
      return 'Управление остановлено: нет доступа к экрану или к управлению мышью и клавиатурой';
    case 'disconnected':
      return 'Управление завершено: соединение со звонком прервано';
    case 'replaced':
      return null;
  }
}

export const VIEWER_NOTICE_TEXT: Record<ViewerNotice, string> = {
  revoked: 'Управление завершено',
  ended: 'Демонстрация остановлена. Управление завершено',
  lost: 'Пропала связь. Управление остановлено',
};
