import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Placeholder } from '../../src/features/scaffold/placeholder';

/** Members, invite code, chores, stickers, settings. Filled in by T12. */
export default function HouseholdRoute(): ReactElement {
  const { t } = useTranslation();
  return (
    <Placeholder
      title={t('household.title')}
      caption={t('household.caption')}
      body={t('household.emptyBody')}
      pose="peeking"
      sprig="lavender"
    />
  );
}
