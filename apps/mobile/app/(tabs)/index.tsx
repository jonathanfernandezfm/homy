import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Placeholder } from '../../src/features/scaffold/placeholder';

/** Greeting, today’s tasks and the quick-log grid. Filled in by T9. */
export default function HomeRoute(): ReactElement {
  const { t } = useTranslation();
  return (
    <Placeholder
      title={t('home.todayTitle')}
      caption={t('home.todayCaption')}
      body={t('home.emptyTodayBody')}
      pose="sleeping"
      sprig="olive"
    />
  );
}
