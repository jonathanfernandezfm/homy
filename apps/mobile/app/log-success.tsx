import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Placeholder } from '../src/features/scaffold/placeholder';

/** The success moment: points, streak, and 8 seconds of undo. Filled in by T9. */
export default function LogSuccessRoute(): ReactElement {
  const { t } = useTranslation();
  return (
    <Placeholder
      title={t('logging.successTitle')}
      body={t('home.emptyTodayBody')}
      pose="sitting"
      sprig={null}
    />
  );
}
