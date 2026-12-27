import { useMediaQuery } from '@xipkg/utils';
import { Drawer } from '@xipkg/drawer';
import { Sidebar, SidebarInset } from '@xipkg/sidebar';
import { SideBarItems } from './SideBarItems';
import { SidebarProvider } from '@xipkg/sidebar';
import { FIRST_STEPS_EXPAND_SIDEBAR_EVENT, useCurrentUser } from 'common.services';
import {
  NEW_YEAR_PROMO_ENDS_AT,
  SUBSCRIPTION_BILLING_ENABLED,
  isNewYearPromoActive,
} from 'common.subscription';
import { FirstStepsTourHost, useFocusModeStore, useSupportModalStore } from 'common.ui';
import { useLocation, useNavigate } from '@tanstack/react-router';
import { SupportModal } from './SupportModal';
import { SubscriptionReleaseNoteHost } from './announcements/SubscriptionReleaseNoteHost';
import { PostLessonFeedbackHost } from './feedback/PostLessonFeedbackHost';
import {
  SubscriptionHost,
  useSubscriptionClock,
  withoutUnpaidInvoiceSearch,
} from 'features.subscription';
import { useMenuStore } from '../store';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { MobileBottomBar } from './MobileBottomBar';
import { MobileMenuDrawerContent } from './MobileMenuDrawerContent';
import { NavigationDrawerContent } from './NavigationDrawerContent';
import {
  DRAWER_CONTENT_ABOVE_BAR_CLASS,
  MOBILE_BOTTOM_BAR_HEIGHT,
  isBoardPath,
  isCallPath,
} from './constants';
import { SettingsSidebar } from './SettingsSidebar';
import { NewYearPromoModal } from './NewYearPromoNotice';
import { isNewYearPromoModalSearch, withoutNewYearPromoSearch } from './newYearPromoSearch';
import { useSettingsSearch } from './useSettingsSearch';
import {
  isSettingsPath,
  rememberSettingsReturn,
  resolveSettingsSlug,
} from 'modules.profile/sections';

const SIDEBAR_WIDTH_EXPANDED = '260px';
const SIDEBAR_WIDTH_COLLAPSED = '72px';

const NavigationLayout = ({ children }: { children: React.ReactNode }) => {
  const isMobile = useMediaQuery('(max-width: 960px)');
  const location = useLocation();
  const { pathname } = location;
  const navigate = useNavigate();
  const settingsSearch = useSettingsSearch();
  const latestLocation = useRef({ location, settingsSearch });
  latestLocation.current = { location, settingsSearch };
  const onSettings = isSettingsPath(pathname);
  const { isOpen, isDesktopOpen, open: openMenu, close } = useMenuStore();
  const focusMode = useFocusModeStore((s) => s.focusMode);
  const isSupportOpen = useSupportModalStore((s) => s.isOpen);
  const setSupportOpen = useSupportModalStore((s) => s.setOpen);
  const hideMobileNav = isMobile && (focusMode || isBoardPath(pathname) || isCallPath(pathname));
  const { data: user, isLoading: userLoading } = useCurrentUser();
  const { now: promoNow, refresh: refreshPromoTime } = useSubscriptionClock(
    Date.parse(NEW_YEAR_PROMO_ENDS_AT),
  );
  const promoAvailable =
    SUBSCRIPTION_BILLING_ENABLED &&
    user?.default_layout === 'tutor' &&
    isNewYearPromoActive(promoNow);
  const promoFromUrl = isNewYearPromoModalSearch(location.search);
  const [promoOpen, setPromoOpen] = useState(false);
  const promoTrigger = useRef<HTMLButtonElement | null>(null);
  const promoPendingAfterDrawer = useRef(false);
  const promoVisible = promoAvailable && (promoOpen || promoFromUrl);

  const clearPromoSearch = () => {
    if (!isNewYearPromoModalSearch(latestLocation.current.location.search)) return;
    void navigate({
      // Параметры поиска различаются между маршрутами, контракт модалки общий.
      // @ts-expect-error TanStack Router search params typing issue
      search: (prev: Record<string, unknown> = {}) => withoutNewYearPromoSearch(prev),
      replace: true,
    });
  };

  const onPromoOpenChange = (open: boolean) => {
    setPromoOpen(open);
    if (!open) clearPromoSearch();
  };

  useEffect(() => {
    if (promoAvailable) return;

    promoPendingAfterDrawer.current = false;
    setPromoOpen(false);
    // Пока профиль грузится, ссылку не снимаем: иначе диплинк пропадёт до проверки роли.
    if (!userLoading && promoFromUrl) clearPromoSearch();
  }, [navigate, promoAvailable, promoFromUrl, userLoading]);

  const openPromo = (trigger: HTMLButtonElement) => {
    promoTrigger.current = trigger;
    if (isMobile) {
      // DrawerClose закрывает меню; ждём, пока vaul освободит фокус и блокировку скролла.
      promoPendingAfterDrawer.current = true;
      return;
    }
    setPromoOpen(true);
  };

  const onDrawerAnimationEnd = (open: boolean) => {
    if (open || useMenuStore.getState().isOpen || !promoPendingAfterDrawer.current) return;
    promoPendingAfterDrawer.current = false;
    if (promoAvailable) setPromoOpen(true);
  };

  const restorePromoFocus = () => {
    const trigger = promoTrigger.current;
    promoTrigger.current = null;
    if (isMobile) {
      document.querySelector<HTMLElement>('[data-umami-event="navigation-mobile-menu"]')?.focus();
    } else if (trigger?.isConnected) {
      trigger.focus();
    }
  };

  const onOpenPromo = promoAvailable ? openPromo : undefined;

  // Старые ссылки ?profile=personalInfo открывают страницу настроек.
  // Путь, с которого ушли, запоминаем для кнопки «Назад».
  useLayoutEffect(() => {
    const current = latestLocation.current.location;
    const profile =
      current.search && typeof current.search === 'object' && 'profile' in current.search
        ? current.search.profile
        : undefined;

    if (!isSettingsPath(current.pathname)) {
      const search =
        current.search && typeof current.search === 'object'
          ? withoutNewYearPromoSearch(
              withoutUnpaidInvoiceSearch(current.search as Record<string, unknown>),
            )
          : current.search;
      rememberSettingsReturn(current.pathname, search);
    }

    if (typeof profile !== 'string' || profile.length === 0) return;

    void navigate({
      to: '/settings/$section',
      params: { section: resolveSettingsSlug(profile) },
      search: latestLocation.current.settingsSearch,
      replace: true,
    });
  }, [location.href, navigate]);

  // Мемоизируем children, чтобы они не пересоздавались при изменении isMobile
  const stableChildren = useMemo(() => children, [children]);

  const insetClassName =
    focusMode || hideMobileNav
      ? isMobile
        ? 'w-full h-screen min-h-0 overflow-hidden'
        : 'h-screen min-h-0 overflow-hidden'
      : isMobile
        ? 'h-dvh min-h-0 w-full overflow-hidden'
        : 'h-screen min-h-0 overflow-hidden';

  // paddingBottom через style: динамический `pb-[${n}px]` Tailwind JIT не генерирует.
  // --calls-layout-bottom-offset читают Call / доски / PreJoin, чтобы не залезать под
  // fixed MobileBottomBar.
  const insetStyle =
    isMobile && !hideMobileNav
      ? ({
          paddingBottom: MOBILE_BOTTOM_BAR_HEIGHT,
          '--calls-layout-bottom-offset': `${MOBILE_BOTTOM_BAR_HEIGHT}px`,
        } as React.CSSProperties)
      : undefined;

  // Используем один компонент, который условно рендерит нужную структуру
  // но children всегда остаются в одном месте с одним ключом
  // Это позволяет React сохранять состояние компонентов при переключении
  return (
    <>
      {/* Мобильное меню по бургеру — список навигации (не перекрывает нижнюю панель) */}
      {isMobile && !hideMobileNav && (
        <Drawer
          open={isOpen}
          onOpenChange={(open) => (open ? openMenu() : close())}
          onAnimationEnd={onDrawerAnimationEnd}
          modal
        >
          <NavigationDrawerContent className={DRAWER_CONTENT_ABOVE_BAR_CLASS}>
            <MobileMenuDrawerContent onClose={close} onOpenPromo={onOpenPromo} />
          </NavigationDrawerContent>
        </Drawer>
      )}

      {/* Desktop Sidebar — скрыт в режиме фокуса */}
      {!isMobile && !focusMode && (
        <Sidebar
          id="sidebar"
          data-sidebar-expanded={onSettings || isDesktopOpen ? 'true' : 'false'}
          collapsible="icon"
          className="bg-background-page border-r-border-default absolute w-full border-r md:w-(--sidebar-width)"
        >
          {onSettings ? <SettingsSidebar /> : <SideBarItems onOpenPromo={onOpenPromo} />}
        </Sidebar>
      )}

      {/* Children всегда рендерятся в одном месте с одним ключом и одним типом элемента */}
      {/* Используем SidebarInset для обоих случаев, чтобы React сохранял состояние */}
      <SidebarInset className={insetClassName} style={insetStyle} key="navigation-content">
        {stableChildren}
      </SidebarInset>

      {/* Мобильная нижняя панель — скрыта в фокусе, на доске и на экране звонка */}
      {isMobile && !hideMobileNav && <MobileBottomBar />}

      <FirstStepsTourHost />
      <SupportModal open={isSupportOpen} onOpenChange={setSupportOpen} />
      {promoAvailable && (
        <NewYearPromoModal
          open={promoVisible}
          onOpenChange={onPromoOpenChange}
          now={promoNow}
          refresh={refreshPromoTime}
          restoreFocus={restorePromoFocus}
        />
      )}
      <SubscriptionReleaseNoteHost />
      <PostLessonFeedbackHost />
      <SubscriptionHost />
    </>
  );
};

export const Navigation = ({ children }: { children: React.ReactNode }) => {
  const isMobile = useMediaQuery('(max-width: 960px)');
  const { pathname } = useLocation();
  const onSettings = !isMobile && isSettingsPath(pathname);
  const { isOpen, toggle, isDesktopOpen, setDesktopOpen } = useMenuStore();
  const focusMode = useFocusModeStore((s) => s.focusMode);
  const setFocusMode = useFocusModeStore((s) => s.setFocusMode);

  // В режиме фокуса — выход по Esc
  useEffect(() => {
    const expand = () => setDesktopOpen(true);
    window.addEventListener(FIRST_STEPS_EXPAND_SIDEBAR_EVENT, expand);
    return () => window.removeEventListener(FIRST_STEPS_EXPAND_SIDEBAR_EVENT, expand);
  }, [setDesktopOpen]);

  useEffect(() => {
    if (!focusMode) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFocusMode(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [focusMode, setFocusMode]);

  // Мемоизируем children, чтобы они не пересоздавались при изменении размера окна
  const stableChildren = useMemo(() => children, [children]);

  // Динамически выбираем пропсы для SidebarProvider в зависимости от размера экрана
  const sidebarOpen = isMobile ? isOpen : onSettings || isDesktopOpen;
  const sidebarOnOpenChange = isMobile
    ? toggle
    : (open: boolean) => {
        if (onSettings) return;
        setDesktopOpen(open);
      };

  // Используем один SidebarProvider с динамическими пропсами вместо условного рендеринга
  // Это предотвращает пересоздание всего дерева компонентов при изменении размера окна
  // В режиме фокуса (доска на весь экран) не показываем верхний хедер приложения
  const sidebarWidth = sidebarOpen ? SIDEBAR_WIDTH_EXPANDED : SIDEBAR_WIDTH_COLLAPSED;

  return (
    <SidebarProvider
      open={sidebarOpen}
      onOpenChange={sidebarOnOpenChange}
      style={
        {
          '--sidebar-width': sidebarWidth,
        } as React.CSSProperties
      }
    >
      <NavigationLayout>{stableChildren}</NavigationLayout>
    </SidebarProvider>
  );
};
