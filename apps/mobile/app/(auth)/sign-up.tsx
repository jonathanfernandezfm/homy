import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Placeholder } from '../../src/features/scaffold/placeholder';

/** Account creation. Filled in by T8. */
export default function SignUpRoute(): ReactElement {
  const { t } = useTranslation();
  return (
    <Placeholder
      title={t('auth.signUp')}
      caption={t('auth.welcomeCaption')}
      body={t('auth.welcomeBody')}
      sprig="lavender"
    />
  );
}
