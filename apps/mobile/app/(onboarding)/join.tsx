import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Placeholder } from '../../src/features/scaffold/placeholder';

/** Eight characters, case-insensitive, dashes forgiven. Filled in by T8. */
export default function JoinHouseholdRoute(): ReactElement {
  const { t } = useTranslation();
  return (
    <Placeholder
      title={t('onboarding.joinHousehold')}
      caption={t('onboarding.startCaption')}
      body={t('onboarding.joinHouseholdBody')}
      pose="peeking"
      sprig="lavender"
    />
  );
}
