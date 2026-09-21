import { type ReactElement, type ReactNode, useState } from 'react';
import { type LayoutChangeEvent, StyleSheet, View } from 'react-native';
import { borderWidth, colors, MIN_TOUCH_TARGET, spacing } from '../../design/tokens';
import { Text } from '../atoms/text';

/**
 * Below this the rule stops reading as a rule and starts reading as a stray
 * dash — a long headword beside a wide action on a narrow phone leaves it a
 * dozen pixels — so it bows out and leaves the space empty.
 */
const RULE_MIN_WIDTH = 32;

export interface SectionHeaderProps {
  readonly title: string;
  /**
   * The small italic line under the title, set like the gloss under a
   * dictionary headword: "noun · what this part of the screen is for".
   */
  readonly caption?: string;
  /** A button, a chip, a count — anything that belongs to the section. */
  readonly action?: ReactNode;
  readonly testID?: string;
}

/**
 * The dictionary-style section header that gives Homy its apothecary feel
 * (spec §6): a serif headword, a hairline rule that runs to the right edge, and
 * an italic gloss underneath.
 *
 * The headword and the action share one row, and the gloss sits under both. It
 * is laid out that way so the action lands on the *title's* line rather than
 * halfway down the block — "Manage" hanging under the rule was the thing that
 * looked wrong — and so that the row is simply as tall as the tallest thing in
 * it. The alternative, a short slot the button overflows, aligns just as well
 * on screen and then loses every touch outside its bounds on Android, where a
 * 48 px button in a 28 px parent is a 28 px button.
 *
 * The header is one accessibility node carrying the title and the gloss
 * together, so a screen reader hears one heading rather than two; the action
 * stays outside it, because a button inside a header node is a button nobody
 * can reach.
 */
export function SectionHeader({
  title,
  caption,
  action,
  testID,
}: SectionHeaderProps): ReactElement {
  // Visible until measured, so the server render and the first client render agree.
  const [ruleTooShort, setRuleTooShort] = useState(false);
  const onRuleLayout = (event: LayoutChangeEvent): void => {
    setRuleTooShort(event.nativeEvent.layout.width < RULE_MIN_WIDTH);
  };

  return (
    <View testID={testID} style={styles.wrapper}>
      <View style={styles.titleRow}>
        <View
          accessible
          accessibilityRole="header"
          accessibilityLabel={caption === undefined ? title : `${title}. ${caption}`}
          style={styles.headword}
        >
          <Text variant="sectionTitle" importantForAccessibility="no">
            {title}
          </Text>
          <View
            onLayout={onRuleLayout}
            style={[styles.rule, ruleTooShort ? styles.ruleHidden : null]}
          />
        </View>
        {action === undefined ? null : <View style={styles.action}>{action}</View>}
      </View>
      {caption === undefined ? null : (
        // Outside the header node now, so it is hidden outright rather than
        // merely overridden by the node's own label: the heading above already
        // says these words, and a reader should hear them once.
        <Text
          variant="sectionCaption"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {caption}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignSelf: 'stretch',
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  headword: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  rule: {
    flex: 1,
    height: borderWidth.hairline,
    backgroundColor: colors.borderStrong,
  },
  ruleHidden: {
    opacity: 0,
  },
  action: {
    // Tall enough to hold whatever it is given — a 48 px button, a 36 px chip —
    // and centred, so the row grows around the action instead of clipping it.
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: 'center',
  },
});
