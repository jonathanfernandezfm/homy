import { isQrToken } from '@homy/domain';
import { useLocalSearchParams } from 'expo-router';
import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Placeholder } from '../../src/features/scaffold/placeholder';

/**
 * Where a scanned sticker, the Android widget and an app-icon quick action all
 * land: `homy://q/<token>`, or the printed `{PUBLIC_URL}/q/<token>` bounced
 * through the API's landing page (spec §3.1).
 *
 * T9 turns the token into a `tracking.logByQr` call and the success sheet. For
 * now the route proves the link plumbing end to end: the token arrives, and an
 * unusable one is told apart from a usable one by the domain's own rule rather
 * than by a second opinion written here.
 */
export default function QrTokenRoute(): ReactElement {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ token?: string; source?: string }>();
  const token = params.token ?? '';
  const valid = isQrToken(token);

  return (
    <Placeholder
      title={valid ? t('logging.scanTitle') : t('logging.scanInvalid')}
      caption={valid ? t('logging.scanCaption') : undefined}
      body={valid ? t('logging.successBody', { chore: token }) : t('logging.scanRetry')}
      pose={valid ? 'sitting' : 'peeking'}
      sprig={null}
    />
  );
}
