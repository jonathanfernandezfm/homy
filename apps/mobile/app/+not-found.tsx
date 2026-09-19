import { useRouter } from 'expo-router';
import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '../src/ui/molecules/empty-state';
import { Screen } from '../src/ui/organisms/screen';

/** A link to something that is not here — a stale sticker, a deleted chore. */
export default function NotFoundRoute(): ReactElement {
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <Screen sprig="lavender">
      <EmptyState
        title={t('error.title')}
        body={t('logging.scanRetry')}
        pose="peeking"
        actionLabel={t('nav.home')}
        onAction={() => router.replace('/')}
      />
    </Screen>
  );
}
