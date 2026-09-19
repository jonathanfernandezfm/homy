import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Placeholder } from '../../src/features/scaffold/placeholder';

/** The feed, grouped by day, with kudos and undo. Filled in by T11. */
export default function ActivityRoute(): ReactElement {
  const { t } = useTranslation();
  return (
    <Placeholder
      title={t('activity.title')}
      caption={t('activity.caption')}
      body={t('activity.emptyBody')}
      pose="sleeping"
      sprig="fern"
    />
  );
}
