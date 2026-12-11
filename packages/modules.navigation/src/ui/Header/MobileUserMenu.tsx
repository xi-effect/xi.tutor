import { useState } from 'react';
import { Button } from '@xipkg/button';
import { Drawer, DrawerTrigger } from '@xipkg/drawer';
import { UserProfile } from '@xipkg/userprofile';
import { useTranslation } from 'react-i18next';

import { DESKTOP_DOWNLOAD_URL, DRAWER_CONTENT_ABOVE_BAR_CLASS } from '../constants';
import { NavigationDrawerContent } from '../NavigationDrawerContent';
import { UserPlanBadge } from './UserPlanBadge';
import { Close, Download, Exit, Settings } from '@xipkg/icons';
import { useCurrentUser } from 'common.services';
import { isDesktopNative, openUrl } from 'common.platform';
import { cn } from '@xipkg/utils';

const menuRowClassName = cn(
  'border-border-default bg-background-surface hover:bg-background-page flex h-12 w-full items-center gap-3 rounded-xl border px-4 text-left transition-colors',
);

const logoutRowClassName = cn(
  menuRowClassName,
  'border-border-error hover:bg-status-error-background',
);

interface MobileUserMenuProps {
  userId: number;
  onOpenProfile: () => void;
  onLogout: () => void;
  profileText: string;
  logoutText: string;
}

export const MobileUserMenu = ({
  userId,
  onOpenProfile,
  onLogout,
  profileText,
  logoutText,
}: MobileUserMenuProps) => {
  const { t } = useTranslation('navigation');
  const { data: user } = useCurrentUser();
  const showInstallApp = !isDesktopNative();

  const displayName = user?.display_name?.trim() || '';

  const [open, setOpen] = useState(false);

  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <DrawerTrigger asChild>
        <Button
          variant="none"
          className="text-text-primary hover:bg-background-subtle focus:bg-background-subtle size-10 shrink-0 overflow-hidden rounded-xl p-0"
          data-umami-event="header-user-menu-open"
          data-umami-event-device="mobile"
        >
          <UserProfile id="userprofile" userId={userId} size="40" withOutText />
        </Button>
      </DrawerTrigger>
      <NavigationDrawerContent className={DRAWER_CONTENT_ABOVE_BAR_CLASS}>
        <div className="dark:bg-background-surface flex flex-col gap-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <div className="size-10 shrink-0 overflow-hidden rounded-full">
                <UserProfile id="userprofile-footer" userId={userId} size="40" withOutText />
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-m-base text-text-primary truncate font-medium">
                  {displayName}
                </span>
                {user?.email ? (
                  <span className="text-text-secondary truncate text-xs">{user.email}</span>
                ) : null}
                <UserPlanBadge />
              </div>
            </div>
            <button
              type="button"
              aria-label={t('close')}
              onClick={() => setOpen(false)}
              className="bg-background-page hover:bg-background-subtle focus:bg-background-subtle flex size-10 shrink-0 items-center justify-center rounded-lg transition-colors"
            >
              <Close className="fill-icon-primary size-5" />
            </button>
          </div>

          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenProfile();
              }}
              data-umami-event="header-profile-open"
              data-umami-event-device="mobile"
              className={menuRowClassName}
            >
              <Settings className="fill-icon-primary size-6 shrink-0" />
              <span className="text-m-base text-text-primary font-medium">{profileText}</span>
            </button>
            {showInstallApp && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  void openUrl(DESKTOP_DOWNLOAD_URL);
                }}
                data-umami-event="header-desktop-install"
                data-umami-event-device="mobile"
                className={menuRowClassName}
              >
                <Download className="fill-icon-primary size-6 shrink-0" />
                <span className="text-m-base text-text-primary font-medium">{t('installApp')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onLogout();
              }}
              data-umami-event="header-logout"
              data-umami-event-device="mobile"
              className={logoutRowClassName}
            >
              <Exit className="fill-icon-danger size-6 shrink-0" />
              <span className="text-m-base text-text-danger font-medium">{logoutText}</span>
            </button>
          </div>
        </div>
      </NavigationDrawerContent>
    </Drawer>
  );
};
