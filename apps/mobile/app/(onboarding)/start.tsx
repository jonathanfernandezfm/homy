import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Placeholder } from '../../src/features/scaffold/placeholder';

/** Create a home or join one with a code. Filled in by T8. */
export default function OnboardingStartRoute(): ReactElement {
  const { t } = useTranslation();
  return (
    <Placeholder
      title={t('onboarding.startTitle')}
      caption={t('onboarding.startCaption')}
      body={t('onboarding.createHouseholdBody')}
      pose="peeking"
      sprig="olive"
    />
  );
}
