import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Placeholder } from '../src/features/scaffold/placeholder';

/** Full-screen camera with a cozy frame. Filled in by T9. */
export default function ScanRoute(): ReactElement {
  const { t } = useTranslation();
  return (
    <Placeholder
      title={t('logging.scanTitle')}
      caption={t('logging.scanCaption')}
      body={t('logging.scanRetry')}
      pose="peeking"
      sprig={null}
    />
  );
}
