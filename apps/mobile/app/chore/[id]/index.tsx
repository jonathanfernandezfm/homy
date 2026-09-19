import { useLocalSearchParams } from 'expo-router';
import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Placeholder } from '../../../src/features/scaffold/placeholder';

/** One chore: its tile, its schedule, its QR sticker. Filled in by T10. */
export default function ChoreDetailRoute(): ReactElement {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();

  return (
    <Placeholder
      title={t('chores.qrTitle')}
      caption={id}
      body={t('chores.qrBody')}
      pose="sitting"
      sprig="berry"
    />
  );
}
