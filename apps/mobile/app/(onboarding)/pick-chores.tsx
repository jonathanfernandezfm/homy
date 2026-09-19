import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Placeholder } from '../../src/features/scaffold/placeholder';

/** The catalog grid with the common chores preselected. Filled in by T8. */
export default function PickChoresRoute(): ReactElement {
  const { t } = useTranslation();
  return (
    <Placeholder
      title={t('onboarding.pickChoresTitle')}
      caption={t('onboarding.pickChoresCaption')}
      body={t('home.emptyChoresBody')}
      pose="sitting"
      sprig="berry"
    />
  );
}
