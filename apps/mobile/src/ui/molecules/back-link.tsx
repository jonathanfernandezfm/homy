import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../atoms/button';
import { type Icon, uiIcons } from '../icons/registry';

export interface BackLinkProps {
  /** Already translated: "Back", or "Close" on a screen that is dismissed. */
  readonly label: string;
  readonly onPress: () => void;
  /** `back` by default; hand in `uiIcons.close` for a modal. */
  readonly icon?: Icon;
  /** Defaults to the label; override where the label alone is not a sentence. */
  readonly accessibilityLabel?: string;
  readonly testID?: string;
}

/**
 * The one way out of a screen that is not a tab: an arrow and a word, top left,
 * on the same inset as every heading under it.
 *
 * One component rather than a ghost `Button` per screen, because that is how
 * the app ended up with three different affordances — a centred "← Back" on the
 * stack screens (a ghost button in a column stretches, and its centred label
 * looks deliberate), a left-aligned one on the auth forms, and a bare word on
 * the right of the Points heading.
 *
 * The arrow sits on the content inset rather than `lg` inside it, which is what
 * makes it line up with every heading below. That is done by dropping the
 * button's own horizontal padding (`flush`) rather than by pulling the button
 * left with a negative margin: the margin put a sixteen-pixel strip of the
 * button outside its parent, and Android does not deliver touches there — a
 * dead edge on exactly the control people reach for first. The target stays a
 * full 48 px tall and at least 48 px wide (`PressableScale`'s floor).
 */
export function BackLink({
  label,
  onPress,
  icon = uiIcons.back,
  accessibilityLabel,
  testID,
}: BackLinkProps): ReactElement {
  return (
    <View style={styles.row}>
      <Button
        label={label}
        onPress={onPress}
        variant="ghost"
        icon={icon}
        flush
        accessibilityLabel={accessibilityLabel}
        testID={testID}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    alignSelf: 'flex-start',
  },
});
