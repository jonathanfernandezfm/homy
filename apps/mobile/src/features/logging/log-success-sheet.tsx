import { type ReactElement, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useMotion } from '../../design/motion';
import { spacing } from '../../design/tokens';
import { translateChoreName } from '../../lib/i18n/chore-name';
import { errorMessageForReason } from '../../lib/i18n/errors';
import { useLogAttemptStore } from '../../state/log-attempt-store';
import { Button } from '../../ui/atoms/button';
import { PointsBadge } from '../../ui/atoms/points-badge';
import { Text } from '../../ui/atoms/text';
import { uiIcons } from '../../ui/icons/registry';
import { CatMascot } from '../../ui/illustrations/cat';
import { InlineNotice } from '../../ui/molecules/inline-notice';
import { Sheet } from '../../ui/organisms/sheet';
import { useCountUp } from './count-up';
import type { LogAttempt } from './log-attempt';
import { SuccessLeaves } from './success-leaves';
import { SHEET_UNDO_SECONDS, startUndoClock, undoOffer, undoSecondsLeft } from './undo-window';
import { useLogger } from './use-logger';

export interface LogSuccessSheetProps {
  /** Closes the moment. The route decides where that leaves the reader. */
  readonly onDismiss: () => void;
}

/**
 * The success moment: what a tap earned, and eight seconds to change your mind.
 *
 * One component for all four ways a log can start — a tile, a task, a scan, a
 * link — because they all end here, and the four states below are the whole of
 * what a log can be. Rendering the *pending* state is the point: the sheet opens
 * on the tap, not on the answer, so the app reacts at the speed of the finger
 * and the numbers arrive a moment later (spec §1, §6).
 *
 * A duplicate is drawn exactly like a first log. The API hands back the earlier
 * one on a double tap (spec §3.1), and as far as the person is concerned they
 * tapped once and the chore is done — telling them "already logged" would be
 * correcting them for the app's own race.
 */
export function LogSuccessSheet({ onDismiss }: LogSuccessSheetProps): ReactElement | null {
  const { t } = useTranslation();
  const motion = useMotion();
  const attempt = useLogAttemptStore((state) => state.attempt);
  const undoing = useLogAttemptStore((state) => state.undoing);
  const undoRefusal = useLogAttemptStore((state) => state.undoRefusal);
  const { undo } = useLogger();

  if (attempt === null) return null;

  return (
    <Sheet
      visible
      onClose={onDismiss}
      title={titleFor(t, attempt)}
      caption={attempt.status === 'done' ? t('logging.successTitle') : undefined}
      dismissLabel={t('common.close')}
      testID="sheet-log-success"
    >
      <Body
        attempt={attempt}
        undoing={undoing}
        undoRefusal={undoRefusal}
        onUndo={undo}
        onDismiss={onDismiss}
        celebrate={motion.allowsDecorativeMotion}
      />
    </Sheet>
  );
}

function titleFor(t: ReturnType<typeof useTranslation>['t'], attempt: LogAttempt): string {
  switch (attempt.status) {
    case 'pending':
      return t('logging.pendingTitle');
    case 'done':
      return choreTitle(t, attempt.outcome.choreName) ?? t('logging.successTitle');
    case 'failed':
      return t('logging.failedTitle');
    case 'undone':
      return t('logging.undoneTitle');
  }
}

function choreTitle(
  t: ReturnType<typeof useTranslation>['t'],
  storedName: string | null,
): string | null {
  return storedName === null ? null : translateChoreName(t, storedName);
}

interface BodyProps {
  readonly attempt: LogAttempt;
  readonly undoing: boolean;
  readonly undoRefusal: string | null;
  readonly onUndo: () => void;
  readonly onDismiss: () => void;
  readonly celebrate: boolean;
}

function Body({
  attempt,
  undoing,
  undoRefusal,
  onUndo,
  onDismiss,
  celebrate,
}: BodyProps): ReactElement {
  const { t } = useTranslation();

  if (attempt.status === 'pending') {
    return (
      <View style={styles.block} testID="log-pending">
        <View style={styles.art}>
          <CatMascot pose="peeking" size={110} />
        </View>
        <Text variant="body" tone="inkSoft" align="center">
          {t('logging.pendingBody')}
        </Text>
        {attempt.target.points === null ? null : (
          <View style={styles.centered}>
            <PointsBadge
              points={attempt.target.points}
              signed
              size="lg"
              accessibilityLabel={t('logging.earned', { points: attempt.target.points })}
            />
          </View>
        )}
        <ActivityIndicator />
      </View>
    );
  }

  if (attempt.status === 'failed') {
    return (
      <View style={styles.block} testID="log-failed">
        <InlineNotice
          tone="danger"
          title={choreTitle(t, attempt.target.choreName) ?? undefined}
          message={errorMessageForReason(t, attempt.reason)}
          testID="log-error"
        />
        <Button
          label={t('common.close')}
          onPress={onDismiss}
          variant="secondary"
          fullWidth
          testID="close-log-success"
        />
      </View>
    );
  }

  if (attempt.status === 'undone') {
    return (
      <View style={styles.block} testID="log-undone">
        <View style={styles.art}>
          <CatMascot pose="sleeping" size={110} />
        </View>
        <Text variant="body" tone="inkSoft" align="center">
          {t('logging.undoneBody', {
            chore: choreTitle(t, attempt.outcome.choreName) ?? t('nav.home'),
          })}
        </Text>
        <Text variant="caption" align="center">
          {t('logging.balance', { points: attempt.balance })}
        </Text>
        <Button
          label={t('common.close')}
          onPress={onDismiss}
          variant="secondary"
          fullWidth
          testID="close-log-success"
        />
      </View>
    );
  }

  return (
    <DoneBody
      attempt={attempt}
      undoing={undoing}
      undoRefusal={undoRefusal}
      onUndo={onUndo}
      onDismiss={onDismiss}
      celebrate={celebrate}
    />
  );
}

interface DoneBodyProps extends Omit<BodyProps, 'attempt'> {
  readonly attempt: Extract<LogAttempt, { status: 'done' }>;
}

function DoneBody({
  attempt,
  undoing,
  undoRefusal,
  onUndo,
  onDismiss,
  celebrate,
}: DoneBodyProps): ReactElement {
  const { t } = useTranslation();
  const { outcome } = attempt;
  const earned = outcome.pointsEarned + outcome.passBonus;
  const shown = useCountUp(earned, celebrate);

  /**
   * One clock sample in state, ticked until the offer is spent. Both the number
   * and the button are derived from it, so they cannot disagree, and the sheet
   * only re-renders while there is something left to count.
   */
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    return startUndoClock(outcome.answeredAt, setNow);
  }, [outcome.answeredAt]);

  const seconds = undoSecondsLeft(outcome.answeredAt, now);
  const offer = undoOffer({
    status: 'done',
    answeredAt: outcome.answeredAt,
    now,
    refusal: undoRefusal,
  });

  return (
    <View style={styles.block} testID="log-success">
      <View style={styles.art}>
        <SuccessLeaves />
        {/*
         * The eyes-closed painting: this is the one moment in the product that
         * is *about* being pleased with you. The tabby, because the pending
         * state above peeks in as the tabby and the sheet should not swap cats
         * between the tap and the answer.
         */}
        <CatMascot pose="happy" size={120} />
      </View>

      <View style={styles.centered}>
        <PointsBadge
          points={shown}
          signed
          size="lg"
          accessibilityLabel={t('logging.earned', { points: earned })}
          testID="points-earned"
        />
      </View>

      {outcome.choreName === null ? null : (
        <Text variant="body" tone="inkSoft" align="center">
          {t('logging.successBody', { chore: translateChoreName(t, outcome.choreName) })}
        </Text>
      )}

      {outcome.passBonus > 0 ? (
        <Text variant="label" align="center" tone="forest">
          {t('logging.passBonus', { points: outcome.passBonus })}
        </Text>
      ) : null}

      {outcome.streakLength === null ? null : (
        <Text variant="label" align="center" tone="marigold" testID="streak-line">
          {t('logging.streak', { count: outcome.streakLength })}
        </Text>
      )}

      <Text variant="caption" align="center">
        {t('logging.balance', { points: outcome.balance })}
      </Text>

      {offer === 'refused' ? (
        <InlineNotice
          tone="warning"
          title={t('logging.undoRefusedTitle')}
          message={errorMessageForReason(t, undoRefusal)}
          testID="undo-error"
        />
      ) : null}

      <View style={styles.actions}>
        {offer === 'offered' ? (
          <Button
            label={undoing ? t('logging.undoing') : t('common.undo')}
            /*
             * Stable, and not the countdown. A label that changes every second is
             * a label a screen reader re-announces every second, which talks over
             * everything else on the sheet — and eight interruptions is not a
             * kindness. How long there is goes in the hint, which is read once,
             * as the whole window rather than the moment.
             */
            accessibilityLabel={t('common.undo')}
            accessibilityHint={t('logging.undoHint', { seconds: SHEET_UNDO_SECONDS })}
            onPress={onUndo}
            loading={undoing}
            variant="secondary"
            icon={uiIcons.undo}
            fullWidth
            testID="undo-log"
          />
        ) : null}
        {offer === 'offered' ? (
          // The digits are for the eye: the button above already said its piece.
          <Text
            variant="caption"
            align="center"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            {t('logging.undoHint', { seconds })}
          </Text>
        ) : null}
        <Button
          label={t('common.done')}
          onPress={onDismiss}
          variant="primary"
          fullWidth
          testID="close-log-success"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: spacing.md,
  },
  art: {
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  centered: {
    // `alignSelf`, not `alignItems`: `PointsBadge` pins itself to `flex-start`,
    // and a child's `alignSelf` beats its parent's `alignItems`. Shrinking this
    // wrapper to its content and centring *that* is what actually works.
    alignSelf: 'center',
  },
  actions: {
    gap: spacing.sm,
    paddingTop: spacing.sm,
  },
});
