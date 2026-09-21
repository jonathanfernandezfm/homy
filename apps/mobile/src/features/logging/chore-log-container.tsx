import { useLocalSearchParams, useRouter } from 'expo-router';
import { type ReactElement, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLogAttemptStore } from '../../state/log-attempt-store';
import { EmptyState } from '../../ui/molecules/empty-state';
import { Screen } from '../../ui/organisms/screen';
import { useGateReady } from '../session/gate-ready';
import { readChoreLogTarget } from './chore-log-input';
import { choreAttemptKey } from './log-attempt';
import { LogSuccessSheet } from './log-success-sheet';
import { useLogger } from './use-logger';

/**
 * Where a tap on the Android home-screen widget, or on an app-icon quick
 * action, lands: `hofy://log/<choreId>?source=widget` (spec §6).
 *
 * Deliberately the same screen as a scanned sticker in everything but the thing
 * it was handed — one log, the same success sheet, the same eight-second Undo —
 * because from the reader's side they are the same act. `features/scan/
 * qr-log-container.tsx` is its twin, and the three things it refuses to do are
 * true here too: it does not decide whether the chore is real (the API answers
 * `chore_not_found` for anything outside the reader's own households, exactly as
 * it does for an id nobody ever issued), it does not handle being signed out
 * (the gate sends them to sign in and `PendingScanCapture` keeps the tile), and
 * it does not log twice.
 */
export function ChoreLogContainer(): ReactElement | null {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ choreId?: string; source?: string }>();
  const ready = useGateReady();
  const { logChoreById } = useLogger();
  const attempt = useLogAttemptStore((state) => state.attempt);
  const release = useLogAttemptStore((state) => state.release);

  const choreId = params.choreId;
  const source = params.source;
  const reading = useMemo(() => readChoreLogTarget({ choreId, source }), [choreId, source]);

  /** One log per visit, for the reasons `scan/start-token-log.ts` sets out. */
  const started = useRef(false);
  const [busyElsewhere, setBusyElsewhere] = useState(false);

  useEffect(() => {
    if (!ready || reading.kind !== 'chore' || started.current) return;
    started.current = true;
    setBusyElsewhere(!logChoreById(reading.choreId, reading.source));
  }, [logChoreById, ready, reading]);

  /** Cleared on the way out, but only ever this screen's own attempt. */
  const shown = useRef<string | null>(null);
  if (attempt !== null) shown.current = attempt.id;
  useEffect(() => {
    return () => {
      release(shown.current);
    };
  }, [release]);

  const goHome = useCallback(() => {
    // `replace`, not `back`: a widget tap from a locked phone has no back stack.
    router.replace('/');
  }, [router]);

  if (reading.kind === 'invalid' || busyElsewhere) {
    return (
      <Screen sprig="lavender" testID="screen-widget-log-refused">
        <EmptyState
          title={t(reading.kind === 'invalid' ? 'widget.linkInvalid' : 'logging.failedTitle')}
          body={t(reading.kind === 'invalid' ? 'widget.linkInvalidBody' : 'error.generic')}
          pose="peeking"
          sprig={null}
          actionLabel={t('nav.home')}
          onAction={goHome}
        />
      </Screen>
    );
  }

  // Nothing of ours on screen yet; the route is a transparent modal, so what is
  // behind it shows through, which is the right picture for a moment that has
  // not begun.
  if (attempt === null || attempt.target.key !== choreAttemptKey(reading.choreId)) return null;

  return <LogSuccessSheet onDismiss={goHome} />;
}
