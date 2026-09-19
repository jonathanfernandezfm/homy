import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Placeholder } from '../../src/features/scaffold/placeholder';

/** The chore editor, opened empty. Filled in by T10. */
export default function NewChoreRoute(): ReactElement {
  const { t } = useTranslation();
  return (
    <Placeholder
      title={t('chores.newTitle')}
      caption={t('chores.qrBody')}
      body={t('home.emptyChoresBody')}
      pose="peeking"
      sprig="fern"
    />
  );
}
