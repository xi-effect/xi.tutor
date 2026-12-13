import { useEffect } from 'react';
import { cn, useMediaQuery } from '@xipkg/utils';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { isElectronShell } from 'common.platform';
import { useSubscriptionUiStore } from 'common.subscription';
import { useCurrentUser } from 'common.services';
import { THEME_CUSTOMIZATION_ENABLED } from 'common.theme';
import { SubscriptionHeaderCta } from 'features.subscription';
import { useTranslation } from 'react-i18next';
import { pickSettingsSearch, resolveVisibleSection } from '../../model/settingsSections';
import { Content } from './Content';
import { Header } from './Header';

type SettingsSectionProps = {
  slug: string;
};

export const SettingsSection = ({ slug }: SettingsSectionProps) => {
  const { t } = useTranslation('profile');
  const isMobile = useMediaQuery('(max-width: 960px)');
  const navigate = useNavigate();
  const search = useSearch({ strict: false });
  const { data: user } = useCurrentUser();
  const subscriptionScreen = useSubscriptionUiStore((state) => state.screen);
  const section = resolveVisibleSection(slug, {
    isTutor: user?.default_layout === 'tutor',
    themeEnabled: THEME_CUSTOMIZATION_ENABLED,
    desktop: isElectronShell(),
  });

  useEffect(() => {
    if (!user || section.slug === slug) return;

    void navigate({
      to: '/settings/$section',
      params: { section: section.slug },
      search: pickSettingsSearch(search),
      replace: true,
    });
  }, [navigate, search, section.slug, slug, user]);

  if (!user || section.slug !== slug) return null;

  const title = t(section.titleKey);
  const checkoutOwnsHeader = section.id === 'subscription' && subscriptionScreen === 'checkout';

  return (
    <div className="bg-background-page h-full min-h-0 w-full overflow-y-auto overscroll-contain">
      {checkoutOwnsHeader ? null : (
        <div className="bg-background-page sticky top-0 z-20">
          <div className="mx-auto w-full max-w-4xl px-4 pt-4 md:px-8 md:pt-6">
            <Header
              title={title}
              action={section.id === 'subscription' ? <SubscriptionHeaderCta /> : null}
              onBack={
                isMobile
                  ? () => {
                      void navigate({
                        to: '/settings',
                        search: pickSettingsSearch(search),
                      });
                    }
                  : undefined
              }
            />
          </div>
          {section.id === 'shortcuts' ? (
            <div
              id="settings-shortcuts-sticky"
              className="mx-auto w-full max-w-4xl px-4 pt-4 pb-4 md:px-8"
            />
          ) : (
            <div className="h-8" />
          )}
        </div>
      )}
      <div
        className={cn(
          'mx-auto w-full max-w-4xl px-4 pb-6 md:px-8',
          checkoutOwnsHeader && 'pt-4 md:pt-6',
        )}
      >
        <Content activeQuery={section.id} />
      </div>
    </div>
  );
};
