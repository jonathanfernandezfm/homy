import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Placeholder } from '../../src/features/scaffold/placeholder';

/** Name, avatar colour, language. Filled in by T12. */
export default function ProfileSettingsRoute(): ReactElement {
  const { t } = useTranslation();
  return (
    <Placeholder
      title={t('settings.profileTitle')}
      caption={t('settings.profileCaption')}
      body={t('auth.welcomeBody')}
      pose="peeking"
      sprig="berry"
    />
  );
}
