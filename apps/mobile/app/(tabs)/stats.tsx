import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Placeholder } from '../../src/features/scaffold/placeholder';

/** Balance gauge, share donut, bars over time. Filled in by T11. */
export default function StatsRoute(): ReactElement {
  const { t } = useTranslation();
  return (
    <Placeholder
      title={t('stats.title')}
      caption={t('stats.caption')}
      body={t('stats.emptyBody')}
      pose="sitting"
      sprig="berry"
    />
  );
}
