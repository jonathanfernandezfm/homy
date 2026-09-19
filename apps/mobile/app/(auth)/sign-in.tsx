import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Placeholder } from '../../src/features/scaffold/placeholder';

/** Email + password sign-in. Filled in by T8. */
export default function SignInRoute(): ReactElement {
  const { t } = useTranslation();
  return (
    <Placeholder
      title={t('auth.signIn')}
      caption={t('auth.welcomeCaption')}
      body={t('auth.welcomeBody')}
      sprig="fern"
    />
  );
}
