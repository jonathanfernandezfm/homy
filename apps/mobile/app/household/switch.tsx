import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Placeholder } from '../../src/features/scaffold/placeholder';

/** Pick another household, create one, or join one. Filled in by T12. */
export default function HouseholdSwitchRoute(): ReactElement {
  const { t } = useTranslation();
  return (
    <Placeholder
      title={t('household.switchHousehold')}
      caption={t('household.caption')}
      body={t('household.emptyBody')}
      pose="peeking"
      sprig={null}
    />
  );
}
