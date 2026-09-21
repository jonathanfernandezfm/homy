import { useLocalSearchParams, useRouter } from 'expo-router';
import { type ReactElement, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLogAttemptStore } from '../../state/log-attempt-store';
import { EmptyState } from '../../ui/molecules/empty-state';
import { Screen } from '../../ui/organisms/screen';
import { tokenAttemptKey } from '../logging/log-attempt';
import { LogSuccessSheet } from '../logging/log-success-sheet';
import { useLogger } from '../logging/use-logger';
import { useGateReady } from '../session/gate-ready';
import { readScanTarget } from './scan-input';
import { shouldStartTokenLog } from './start-token-log';

/**
 * Where a sticker lands: `hofy://q/<token>`, the printed
 * `{PUBLIC_URL}/q/<token>` bounced through the API's landing page, the Android
 * widget, and an app-icon quick action (spec §6).
 *
 * The screen logs the chore and shows the same success sheet as a tap on Home.
 * Three things it deliberately does not do:
 *
 * - It does not decide whether the token is real. `readScanTarget` asks the
 *   domain, and the API decides whether this reader may use it — a token for a
 *   household they are not in answers `chore_not_found`, exactly as one nobody
 *   ever issued does (spec §4), and the sheet says so kindly.
 * - It does not handle being signed out. The session gate sends them to sign in,
 *   and `PendingScanCapture` keeps the token so it can be resumed afterwards.
 * - It does not log twice. The call is fired once per visit
 *   (`shouldStartTokenLog`), and the resume path hands the token over exactly
 *   once.
 */
export function QrLogContainer(): ReactElement | null {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ token?: string; source?: string }>();
  const ready = useGateReady();
  const { logToken } = useLogger();
  const attempt = useLogAttemptStore((state) => state.attempt);
  const release = useLogAttemptStore((state) => state.release);

  const token = params.token;
  const source = params.source;
  const reading = useMemo(() => readScanTarget({ token, source }), [source, token]);

  /** One log per visit; see `shouldStartTokenLog` for why each part is there. */
  const started = useRef(false);
  /**
   * Set when the logger refused the tap because something else was already in
   * flight. Rare — a resume landing on top of a tile tap — but the alternative
   * is a transparent modal with nothing in it and no way back.
   */
  const [busyElsewhere, setBusyElsewhere] = useState(false);

  useEffect(() => {
    if (!shouldStartTokenLog({ ready, reading, alreadyStarted: started.current })) return;
    started.current = true;
    if (reading.kind !== 'token') return;
    setBusyElsewhere(!logToken(reading.token, reading.source));
  }, [logToken, ready, reading]);

  /** Cleared on the way out, but only ever this screen's own attempt. */
  const shown = useRef<string | null>(null);
  if (attempt !== null) shown.current = attempt.id;
  useEffect(() => {
    return () => {
      release(shown.current);
    };
  }, [release]);

  const goHome = useCallback(() => {
    // `replace`, not `back`: a sticker scanned from a locked phone has no back
    // stack, and the one place that is always right to leave somebody is home.
    router.replace('/');
  }, [router]);

  if (reading.kind === 'invalid') {
    return (
      <Screen sprig="lavender" testID="screen-qr-invalid">
        <EmptyState
          title={t('logging.scanInvalid')}
          body={t('logging.scanRetry')}
          pose="peeking"
          sprig={null}
          actionLabel={t('nav.home')}
          onAction={goHome}
        />
      </Screen>
    );
  }

  if (busyElsewhere) {
    return (
      <Screen sprig="lavender" testID="screen-qr-busy">
        <EmptyState
          title={t('logging.failedTitle')}
          body={t('error.generic')}
          pose="peeking"
          sprig={null}
          actionLabel={t('nav.home')}
          onAction={goHome}
        />
      </Screen>
    );
  }

  // Nothing of ours on screen yet: the gate is still deciding, or the attempt is
  // one frame away. The route is a transparent modal, so what is behind it shows
  // through — which is the right picture for a moment that has not begun.
  if (attempt === null || attempt.target.key !== tokenAttemptKey(reading.token)) return null;

  return <LogSuccessSheet onDismiss={goHome} />;
}
