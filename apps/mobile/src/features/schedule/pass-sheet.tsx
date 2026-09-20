import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { spacing } from '../../design/tokens';
import { Avatar } from '../../ui/atoms/avatar';
import { Button } from '../../ui/atoms/button';
import { PointsBadge } from '../../ui/atoms/points-badge';
import { Text } from '../../ui/atoms/text';
import { InlineNotice } from '../../ui/molecules/inline-notice';
import { Sheet } from '../../ui/organisms/sheet';

export interface PassSheetProps {
  readonly visible: boolean;
  /** Already translated. */
  readonly choreName: string;
  readonly cost: number;
  readonly balanceNow: number;
  readonly balanceAfter: number;
  /** `null` when nobody is left in the rotation to hand it to. */
  readonly receiverName: string | null;
  readonly receiverId: string | null;
  /**
   * Why this pass cannot happen, already worded — `insufficient_points`,
   * `no_receiver`, `already_passed` and the rest. `null` means it can.
   */
  readonly refusal: string | null;
  readonly busy: boolean;
  readonly onConfirm: () => void;
  readonly onClose: () => void;
  readonly testID?: string;
}

/**
 * "Pass this on?" — the whole cost of the decision, before it is made.
 *
 * Three numbers and a name, because those are exactly the four things somebody
 * needs to decide: what it costs, what they have, what they would be left with,
 * and who ends up doing it. The last one matters most and is the reason this is
 * a sheet rather than a one-tap action: passing a chore is something you do
 * *to somebody*, and the product should say whose evening it lands in.
 *
 * When the rules refuse it, the same sheet opens and explains instead —
 * `pass-preview.ts` works the reason out from the domain's own `evaluatePass`
 * before anything is sent, so "you need twenty points" arrives as an
 * explanation rather than as an error.
 */
export function PassSheet({
  visible,
  choreName,
  cost,
  balanceNow,
  balanceAfter,
  receiverName,
  receiverId,
  refusal,
  busy,
  onConfirm,
  onClose,
  testID,
}: PassSheetProps): ReactElement {
  const { t } = useTranslation();
  const allowed = refusal === null;

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={allowed ? t('pass.sheetTitle') : t('pass.cannotTitle')}
      caption={allowed ? t('pass.sheetCaption') : undefined}
      dismissLabel={t('pass.dismiss')}
      testID={testID}
    >
      <Text variant="heading" align="center">
        {choreName}
      </Text>

      {allowed ? null : <InlineNotice tone="warning" message={refusal} testID="pass-refusal" />}

      <View style={styles.lines}>
        <View style={styles.line}>
          <Text variant="body">{t('pass.cost', { count: cost })}</Text>
          <PointsBadge
            points={-cost}
            size="sm"
            tone="quiet"
            accessibilityLabel={t('pass.cost', { count: cost })}
          />
        </View>
        <View style={styles.line}>
          <Text variant="body">{t('pass.balanceNow', { count: balanceNow })}</Text>
          <PointsBadge
            points={balanceNow}
            size="sm"
            accessibilityLabel={t('pass.balanceNow', { count: balanceNow })}
          />
        </View>
        {allowed ? (
          <View style={styles.line}>
            <Text variant="body">{t('pass.balanceAfter', { count: balanceAfter })}</Text>
            <PointsBadge
              points={balanceAfter}
              size="sm"
              tone="sage"
              accessibilityLabel={t('pass.balanceAfter', { count: balanceAfter })}
            />
          </View>
        ) : null}
      </View>

      {receiverName === null ? null : (
        <View
          style={styles.receiver}
          accessible
          accessibilityRole="text"
          accessibilityLabel={`${t('pass.receiver', { name: receiverName })}. ${t(
            'pass.receiverTwice',
          )}`}
        >
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Avatar name={receiverName} seed={receiverId ?? receiverName} size="md" />
          </View>
          <View style={styles.receiverText}>
            <Text variant="bodyStrong">{t('pass.receiver', { name: receiverName })}</Text>
            <Text variant="caption">{t('pass.receiverTwice')}</Text>
          </View>
        </View>
      )}

      {allowed ? (
        <Button
          label={t('pass.confirm')}
          onPress={onConfirm}
          loading={busy}
          fullWidth
          testID="pass-confirm"
        />
      ) : null}
      <Button
        label={allowed ? t('common.cancel') : t('common.close')}
        onPress={onClose}
        variant="secondary"
        fullWidth
        testID="pass-cancel"
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  lines: {
    gap: spacing.sm,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  receiver: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  receiverText: {
    flex: 1,
    gap: 2,
  },
});
