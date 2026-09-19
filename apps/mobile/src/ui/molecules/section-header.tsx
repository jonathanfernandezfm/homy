import type { ReactElement, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { borderWidth, colors, spacing } from '../../design/tokens';
import { Text } from '../atoms/text';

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
 * The title is the accessibility header; the caption is read after it as part
 * of the same node, so a screen reader hears one heading rather than two.
 */
export function SectionHeader({
  title,
  caption,
  action,
  testID,
}: SectionHeaderProps): ReactElement {
  return (
    <View testID={testID} style={styles.wrapper}>
      <View style={styles.titleRow}>
        <View
          accessible
          accessibilityRole="header"
          accessibilityLabel={caption === undefined ? title : `${title}. ${caption}`}
          style={styles.titleBlock}
        >
          <View style={styles.headword}>
            <Text variant="sectionTitle" importantForAccessibility="no">
              {title}
            </Text>
            <View style={styles.rule} />
          </View>
          {caption === undefined ? null : (
            <Text variant="sectionCaption" importantForAccessibility="no">
              {caption}
            </Text>
          )}
        </View>
        {action === undefined ? null : <View style={styles.action}>{action}</View>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignSelf: 'stretch',
    gap: spacing.xs,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  titleBlock: {
    flex: 1,
    gap: 2,
  },
  headword: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  rule: {
    flex: 1,
    height: borderWidth.hairline,
    backgroundColor: colors.borderStrong,
  },
  action: {
    paddingTop: 2,
  },
});
