import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Placeholder } from '../../src/features/scaffold/placeholder';

/** The four per-household toggles (spec §5). Filled in by T12. */
export default function NotificationSettingsRoute(): ReactElement {
  const { t } = useTranslation();
  return (
    <Placeholder
      title={t('settings.notificationsTitle')}
      caption={t('settings.notificationsCaption')}
      body={t('onboarding.notificationsBody')}
      pose="sitting"
      sprig="olive"
    />
  );
}
