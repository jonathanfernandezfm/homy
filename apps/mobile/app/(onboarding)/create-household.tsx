import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Placeholder } from '../../src/features/scaffold/placeholder';

/** Name, timezone, starter chores. Filled in by T8. */
export default function CreateHouseholdRoute(): ReactElement {
  const { t } = useTranslation();
  return (
    <Placeholder
      title={t('onboarding.createHousehold')}
      caption={t('onboarding.startCaption')}
      body={t('onboarding.createHouseholdBody')}
      pose="peeking"
      sprig="fern"
    />
  );
}
