import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { spacing } from '../../design/tokens';
import { Button } from '../atoms/button';
import { Text } from '../atoms/text';
import { InlineNotice } from '../molecules/inline-notice';
import { Sheet } from './sheet';

export interface ConfirmSheetProps {
  readonly visible: boolean;
  readonly title: string;
  /** The italic gloss under the title, as everywhere else. */
  readonly caption?: string;
  /** What is about to happen, in one or two plain sentences. */
  readonly body: string;
  /** An extra line under the body — who inherits, what it costs. */
  readonly detail?: string;
  readonly confirmLabel: string;
  readonly cancelLabel: string;
  /** `danger` paints the confirm button terracotta: leaving, removing. */
  readonly tone?: 'primary' | 'danger';
  readonly busy?: boolean;
  /**
   * What the server said when it refused, already worded. Shown *inside* the
   * sheet rather than closing it, the same way `PassSheet` does: a refusal is
   * an answer to the question that is still on screen.
   */
  readonly refusal?: string | null;
  readonly onConfirm: () => void;
  readonly onClose: () => void;
  readonly dismissLabel: string;
  readonly testID?: string;
}

/**
 * "Are you sure?", in Homy's own voice.
 *
 * Every irreversible or people-affecting action goes through this: leaving a
 * household, removing somebody from one, signing out. React Native's `Alert`
 * would have been shorter and is not an option — it does nothing at all on the
 * web build, which is the surface this app is actually verified on (spec §8) —
 * and a house of three people deserves better than a system dialog anyway.
 *
 * Purely presentational: no mutation, no navigation, no rules. The container
 * decides what a confirmation means; this asks the question.
 */
export function ConfirmSheet({
  visible,
  title,
  caption,
  body,
  detail,
  confirmLabel,
  cancelLabel,
  tone = 'primary',
  busy = false,
  refusal = null,
  onConfirm,
  onClose,
  dismissLabel,
  testID,
}: ConfirmSheetProps): ReactElement {
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={title}
      caption={caption}
      dismissLabel={dismissLabel}
      testID={testID}
    >
      <View style={styles.copy}>
        <Text variant="body" align="center">
          {body}
        </Text>
        {detail === undefined ? null : (
          <Text variant="caption" align="center">
            {detail}
          </Text>
        )}
      </View>

      {refusal === null ? null : (
        <InlineNotice
          tone="danger"
          message={refusal}
          testID={testID === undefined ? undefined : `${testID}-refusal`}
        />
      )}

      <Button
        label={confirmLabel}
        onPress={onConfirm}
        loading={busy}
        variant={tone === 'danger' ? 'danger' : 'primary'}
        fullWidth
        testID={testID === undefined ? undefined : `${testID}-confirm`}
      />
      <Button
        label={cancelLabel}
        onPress={onClose}
        variant="secondary"
        disabled={busy}
        fullWidth
        testID={testID === undefined ? undefined : `${testID}-cancel`}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  copy: {
    gap: spacing.sm,
  },
});
