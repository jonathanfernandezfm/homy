import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Placeholder } from '../src/features/scaffold/placeholder';

/** Select chores, preview, print or share the A4 sheet. Filled in by T10. */
export default function StickersRoute(): ReactElement {
  const { t } = useTranslation();
  return (
    <Placeholder
      title={t('household.stickers')}
      caption={t('chores.qrBody')}
      body={t('chores.qrBody')}
      pose="sitting"
      sprig="olive"
    />
  );
}
