import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { readStoredLanguage, syncLanguageSideEffects, type AppLanguage } from 'common.ui/language';

// Re-export language helpers for app usage (lightweight entry, no UI)
export {
  setAppLanguage,
  applyUserLanguage,
  getAppLanguage,
  getDateLocale,
  type AppLanguage,
} from 'common.ui/language';

/**
 * Загружаем только JSON-локали через `package/locales`,
 * чтобы не тянуть UI-граф пакетов в критический путь старта.
 */
const loadTranslations = async () => {
  const [
    { signinEn, signinRu },
    { signupEn, signupRu },
    { resetPasswordEn, resetPasswordRu },
    { navigationEn, navigationRu },
    { welcomeEn, welcomeRu, welcomeRoleEn, welcomeRoleRu, welcomeAboutEn, welcomeAboutRu },
    { calendarEn, calendarRu },
    { commonUiEn, commonUiRu },
    { commonServicesEn, commonServicesRu },
    { profileEn, profileRu },
    { mainEn, mainRu },
    { classroomEn, classroomRu },
    { classroomsEn, classroomsRu },
    { materialsEn, materialsRu },
    { mathBankEn, mathBankRu },
    { paymentsEn, paymentsRu },
    { boardEn, boardRu },
    { shortcutsEn, shortcutsRu },
    { callsEn, callsRu },
    { lessonRecordingEn, lessonRecordingRu },
    { editorEn, editorRu },
    { lessonAddEn, lessonAddRu },
    { lessonMoveEn, lessonMoveRu },
    { lessonCancelEn, lessonCancelRu },
    { lessonInfoEn, lessonInfoRu },
    { lessonChangeEn, lessonChangeRu },
    { lessonStartEn, lessonStartRu },
    { invoiceEn, invoiceRu },
    { invoiceCardEn, invoiceCardRu },
    { paymentApproveEn, paymentApproveRu },
    { paymentsTableEn, paymentsTableRu },
    { chartsEn, chartsRu },
    { invitesEn, invitesRu },
    { invitesModalEn, invitesModalRu },
    { groupAddEn, groupAddRu },
    { groupManageEn, groupManageRu },
    { groupInviteEn, groupInviteRu },
    { studentsListEn, studentsListRu },
    { classroomRenameEn, classroomRenameRu },
    { materialsAddEn, materialsAddRu },
    { materialsCardEn, materialsCardRu },
    { materialsEditEn, materialsEditRu },
    { materialsDuplicateEn, materialsDuplicateRu },
    { avatarEditorEn, avatarEditorRu },
    { subscriptionEn, subscriptionRu },
    { tagsEn, tagsRu },
    { notesEn, notesRu },
    { emailEn, emailRu },
    { emailConfirmEn, emailConfirmRu },
  ] = await Promise.all([
    import('pages.signin/locales'),
    import('pages.signup/locales'),
    import('pages.reset-password/locales'),
    import('modules.navigation/locales'),
    import('pages.welcome/locales'),
    import('modules.calendar/locales'),
    import('common.ui/locales'),
    import('common.services/locales'),
    import('modules.profile/locales'),
    import('pages.main/locales'),
    import('pages.classroom/locales'),
    import('pages.classrooms/locales'),
    import('pages.materials/locales'),
    import('modules.bank/locales'),
    import('pages.payments/locales'),
    import('modules.board/locales'),
    import('modules.shortcuts/locales'),
    import('@xipkg/calls/locales'),
    import('modules.calls/locales'),
    import('modules.editor/locales'),
    import('features.lesson.add/locales'),
    import('features.lesson.move/locales'),
    import('features.lesson.cancel/locales'),
    import('features.lesson.info/locales'),
    import('features.lesson.change/locales'),
    import('features.lesson.start/locales'),
    import('features.invoice/locales'),
    import('features.invoice.card/locales'),
    import('features.payment.approve/locales'),
    import('features.table/locales'),
    import('features.charts/locales'),
    import('pages.invites/locales'),
    import('features.invites/locales'),
    import('features.group.add/locales'),
    import('features.group.manage/locales'),
    import('features.group.invite/locales'),
    import('features.students.list/locales'),
    import('features.classroom.rename/locales'),
    import('features.materials.add/locales'),
    import('features.materials.card/locales'),
    import('features.materials.edit/locales'),
    import('features.materials.duplicate/locales'),
    import('features.avatar.editor/locales'),
    import('features.subscription/locales'),
    import('features.tags/locales'),
    import('pages.notes/locales'),
    import('pages.email/locales'),
    import('pages.email-confirm/locales'),
  ]);

  return {
    signinEn,
    signinRu,
    signupEn,
    signupRu,
    resetPasswordEn,
    resetPasswordRu,
    navigationEn,
    navigationRu,
    welcomeEn,
    welcomeRu,
    welcomeRoleEn,
    welcomeRoleRu,
    welcomeAboutEn,
    welcomeAboutRu,
    calendarEn,
    calendarRu,
    commonUiEn,
    commonUiRu,
    commonServicesEn,
    commonServicesRu,
    profileEn,
    profileRu,
    mainEn,
    mainRu,
    classroomEn,
    classroomRu,
    classroomsEn,
    classroomsRu,
    materialsEn,
    materialsRu,
    mathBankEn,
    mathBankRu,
    paymentsEn,
    paymentsRu,
    boardEn,
    boardRu,
    shortcutsEn,
    shortcutsRu,
    callsEn: {
      ...callsEn,
      roomUnavailable:
        'The conference is no longer available. Try joining again from the classroom.',
    },
    callsRu: {
      ...callsRu,
      roomUnavailable: 'Конференция недоступна. Попробуйте войти снова из кабинета.',
    },
    lessonRecordingEn,
    lessonRecordingRu,
    editorEn,
    editorRu,
    lessonAddEn,
    lessonAddRu,
    lessonMoveEn,
    lessonMoveRu,
    lessonCancelEn,
    lessonCancelRu,
    lessonInfoEn,
    lessonInfoRu,
    lessonChangeEn,
    lessonChangeRu,
    lessonStartEn,
    lessonStartRu,
    invoiceEn,
    invoiceRu,
    invoiceCardEn,
    invoiceCardRu,
    paymentApproveEn,
    paymentApproveRu,
    paymentsTableEn,
    paymentsTableRu,
    chartsEn,
    chartsRu,
    invitesEn,
    invitesRu,
    invitesModalEn,
    invitesModalRu,
    groupAddEn,
    groupAddRu,
    groupManageEn,
    groupManageRu,
    groupInviteEn,
    groupInviteRu,
    studentsListEn,
    studentsListRu,
    classroomRenameEn,
    classroomRenameRu,
    materialsAddEn,
    materialsAddRu,
    materialsCardEn,
    materialsCardRu,
    materialsEditEn,
    materialsEditRu,
    materialsDuplicateEn,
    materialsDuplicateRu,
    avatarEditorEn,
    avatarEditorRu,
    subscriptionEn,
    subscriptionRu,
    tagsEn,
    tagsRu,
    notesEn,
    notesRu,
    emailEn,
    emailRu,
    emailConfirmEn,
    emailConfirmRu,
  };
};

type Translations = Awaited<ReturnType<typeof loadTranslations>>;

const toResources = (t: Translations, lang: 'en' | 'ru') => {
  const s = lang === 'en' ? 'En' : 'Ru';

  return {
    signin: t[`signin${s}`],
    signup: t[`signup${s}`],
    resetPassword: t[`resetPassword${s}`],
    navigation: t[`navigation${s}`],
    welcomeRole: t[`welcomeRole${s}`],
    welcomeAbout: t[`welcomeAbout${s}`],
    welcome: t[`welcome${s}`],
    calendar: t[`calendar${s}`],
    commonUi: t[`commonUi${s}`],
    commonServices: t[`commonServices${s}`],
    profile: t[`profile${s}`],
    main: t[`main${s}`],
    classroom: t[`classroom${s}`],
    classrooms: t[`classrooms${s}`],
    materials: t[`materials${s}`],
    mathBank: t[`mathBank${s}`],
    payments: t[`payments${s}`],
    board: t[`board${s}`],
    shortcuts: t[`shortcuts${s}`],
    calls: t[`calls${s}`],
    lessonRecording: t[`lessonRecording${s}`],
    editor: t[`editor${s}`],
    lessonAdd: t[`lessonAdd${s}`],
    lessonMove: t[`lessonMove${s}`],
    lessonCancel: t[`lessonCancel${s}`],
    lessonInfo: t[`lessonInfo${s}`],
    lessonChange: t[`lessonChange${s}`],
    lessonStart: t[`lessonStart${s}`],
    invoice: t[`invoice${s}`],
    invoiceCard: t[`invoiceCard${s}`],
    paymentApprove: t[`paymentApprove${s}`],
    paymentsTable: t[`paymentsTable${s}`],
    charts: t[`charts${s}`],
    invites: t[`invites${s}`],
    invitesModal: t[`invitesModal${s}`],
    groupAdd: t[`groupAdd${s}`],
    groupManage: t[`groupManage${s}`],
    groupInvite: t[`groupInvite${s}`],
    studentsList: t[`studentsList${s}`],
    classroomRename: t[`classroomRename${s}`],
    materialsAdd: t[`materialsAdd${s}`],
    materialsCard: t[`materialsCard${s}`],
    materialsEdit: t[`materialsEdit${s}`],
    materialsDuplicate: t[`materialsDuplicate${s}`],
    avatarEditor: t[`avatarEditor${s}`],
    subscription: t[`subscription${s}`],
    tags: t[`tags${s}`],
    notes: t[`notes${s}`],
    email: t[`email${s}`],
    emailConfirm: t[`emailConfirm${s}`],
  };
};

const initI18n = async () => {
  const translations = await loadTranslations();
  const storedLanguage: AppLanguage = readStoredLanguage() ?? 'ru';

  const resources = {
    en: toResources(translations, 'en'),
    ru: toResources(translations, 'ru'),
  };

  await i18n.use(initReactI18next).init({
    resources,
    lng: storedLanguage,
    fallbackLng: 'ru',
    debug: import.meta.env.DEV,
    interpolation: { escapeValue: false },
  });

  syncLanguageSideEffects(storedLanguage);

  i18n.on('languageChanged', (lng) => {
    syncLanguageSideEffects(lng);
  });

  if (import.meta.hot) {
    import.meta.hot.accept('modules.bank/locales', async () => {
      const { mathBankEn, mathBankRu } = await import('modules.bank/locales');
      i18n.addResourceBundle('en', 'mathBank', mathBankEn, true, true);
      i18n.addResourceBundle('ru', 'mathBank', mathBankRu, true, true);
    });

    import.meta.hot.accept('pages.bank/locales', async () => {
      const { mathBankEn, mathBankRu } = await import('pages.bank/locales');
      i18n.addResourceBundle('en', 'mathBank', mathBankEn, true, true);
      i18n.addResourceBundle('ru', 'mathBank', mathBankRu, true, true);
    });
  }
};

export const i18nInitPromise = initI18n();

export default i18n;
