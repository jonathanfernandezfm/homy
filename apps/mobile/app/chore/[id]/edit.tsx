import { useLocalSearchParams } from 'expo-router';
import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Placeholder } from '../../../src/features/scaffold/placeholder';

/** Name, icon, area, effort, recurrence, assignment, reminder. Filled in by T10. */
export default function ChoreEditRoute(): ReactElement {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();

  return (
    <Placeholder
      title={t('chores.editTitle')}
      caption={id}
      body={t('home.emptyChoresBody')}
      pose="peeking"
      sprig="fern"
    />
  );
}
