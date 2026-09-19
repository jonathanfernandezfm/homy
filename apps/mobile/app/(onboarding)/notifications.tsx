import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Placeholder } from '../../src/features/scaffold/placeholder';

/** Asks before the OS does, so a "no" is not permanent. Filled in by T8. */
export default function NotificationPrimerRoute(): ReactElement {
  const { t } = useTranslation();
  return (
    <Placeholder
      title={t('onboarding.notificationsTitle')}
      caption={t('onboarding.notificationsCaption')}
      body={t('onboarding.notificationsBody')}
      pose="sitting"
      sprig="olive"
    />
  );
}
