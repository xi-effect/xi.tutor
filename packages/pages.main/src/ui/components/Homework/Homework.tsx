import { useTranslation } from 'react-i18next';
import { useCurrentUser } from 'common.services';
import { HomeworkHomeWidget } from 'pages.homework';
import { widgetTitleClass } from '../WidgetHeader';
import { galleryShadowHeaderInsetClass } from '../galleryShadowClass';

export const Homework = () => {
  const { t } = useTranslation('main');
  const { data: user } = useCurrentUser();
  const isTutor = user?.default_layout === 'tutor';

  return (
    <HomeworkHomeWidget
      title={t('homework.title')}
      allLabel={t('homework.all')}
      emptyTitle={t(isTutor ? 'homework.tutorEmptyTitle' : 'homework.studentEmptyTitle')}
      emptyDescription={t(
        isTutor ? 'homework.tutorEmptyDescription' : 'homework.studentEmptyDescription',
      )}
      reviewCountLabel={(count) => t('homework.reviewCount', { count })}
      headerClassName={galleryShadowHeaderInsetClass}
      titleClassName={widgetTitleClass}
    />
  );
};
