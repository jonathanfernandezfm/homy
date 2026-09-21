import type { ReactionEmoji } from '@hofy/domain';
import { type ReactElement, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { borderWidth, colors, radius, spacing } from '../../design/tokens';
import { PressableScale } from '../../ui/atoms/pressable-scale';
import { Text } from '../../ui/atoms/text';
import { uiIcons } from '../../ui/icons/registry';
import type { EmojiCount } from './feed-model';

export interface KudosOption {
  readonly emoji: ReactionEmoji;
  /** The emoji's name, so a screen reader hears five different buttons. */
  readonly label: string;
}

export interface KudosBarProps {
  /** The whole palette, for the picker. */
  readonly options: readonly KudosOption[];
  /** Only the ones somebody actually used, with their counts. */
  readonly counts: readonly EmojiCount[];
  readonly mine: ReactionEmoji | null;
  readonly onTap: (emoji: ReactionEmoji) => void;
  /**
   * False on the reader's own entries: thanking yourself would send yourself a
   * notification, which is not a thing a house does. The counts still show.
   */
  readonly canReact: boolean;
  /**
   * The two words drawn beside the icon while the row is otherwise empty —
   * "Say thanks". `openLabel` is what a screen reader hears either way.
   */
  readonly addLabel: string;
  readonly openLabel: string;
  readonly closeLabel: string;
  readonly addHint: string;
  readonly removeHint: string;
  /** "Two said thanks", for the count beside the pills. */
  readonly summary: string;
  readonly testID?: string;
}

/**
 * The little row of thank-yous under an entry.
 *
 * Closed, it shows only the kudos somebody has actually left, plus one button
 * that opens the palette. Five emoji on every row of a scrolling feed would be
 * twenty-five buttons on a screenful, all of them noise until somebody wants
 * one — and the whole palette is one tap away.
 *
 * Tapping a pill that is already yours takes your thanks back, which is the
 * rule `toggledReaction` holds; this component only reports the tap. Nothing
 * here waits for the server either: the container draws the optimistic answer
 * (`reaction-drafts.ts`), so a pill lights up on the frame it was pressed.
 *
 * On an entry nobody has thanked yet, the opener carries its words: a lone
 * 48 px circle under a feed card reads as a strip of empty paper with a dot in
 * it, and the undo row two lines below has been setting the right example all
 * along. Once there are pills to sit beside, the words would be noise on every
 * row of a scrolling feed, so they go away again.
 */
export function KudosBar({
  options,
  counts,
  mine,
  onTap,
  canReact,
  addLabel,
  openLabel,
  closeLabel,
  addHint,
  removeHint,
  summary,
  testID,
}: KudosBarProps): ReactElement {
  const [picking, setPicking] = useState(false);
  const Kudos = uiIcons.kudos;
  const Close = uiIcons.close;
  /** Nothing to sit beside: the opener is the whole row and says so. */
  const bare = counts.length === 0 && !picking;

  const labelFor = (emoji: ReactionEmoji): string =>
    options.find((option) => option.emoji === emoji)?.label ?? emoji;

  return (
    <View style={styles.row} testID={testID}>
      {counts.map((entry) => {
        const isMine = mine === entry.emoji;
        const label = `${labelFor(entry.emoji)}, ${entry.count}`;
        if (!canReact) {
          return (
            <View
              key={entry.emoji}
              accessible
              accessibilityRole="text"
              accessibilityLabel={label}
              style={[styles.pill, isMine ? styles.pillMine : null]}
            >
              <PillBody emoji={entry.emoji} count={entry.count} />
            </View>
          );
        }
        return (
          <PressableScale
            key={entry.emoji}
            testID={testID === undefined ? undefined : `${testID}-${entry.emoji}`}
            accessibilityLabel={label}
            accessibilityHint={isMine ? removeHint : addHint}
            accessibilityRole="button"
            accessibilityState={{ selected: isMine }}
            onPress={() => onTap(entry.emoji)}
            haptic="light"
            style={[styles.pill, isMine ? styles.pillMine : null]}
          >
            <PillBody emoji={entry.emoji} count={entry.count} />
          </PressableScale>
        );
      })}

      {canReact && picking
        ? options.map((option) => (
            <PressableScale
              key={option.emoji}
              testID={testID === undefined ? undefined : `${testID}-pick-${option.emoji}`}
              accessibilityLabel={option.label}
              accessibilityHint={mine === option.emoji ? removeHint : addHint}
              accessibilityRole="button"
              accessibilityState={{ selected: mine === option.emoji }}
              onPress={() => {
                onTap(option.emoji);
                setPicking(false);
              }}
              haptic="light"
              style={[styles.pill, mine === option.emoji ? styles.pillMine : null]}
            >
              <PillBody emoji={option.emoji} count={null} />
            </PressableScale>
          ))
        : null}

      {canReact ? (
        <PressableScale
          testID={testID === undefined ? undefined : `${testID}-toggle`}
          // When the opener carries its words, they *are* its name: a control
          // labelled "Say thanks" on screen and "Choose a thank-you" to the
          // accessibility layer cannot be asked for by the name it shows
          // (WCAG 2.5.3). What it opens moves to the hint instead, which is
          // what a hint is for. Bare, there is nothing visible to contain.
          accessibilityLabel={picking ? closeLabel : bare ? addLabel : openLabel}
          accessibilityHint={bare ? openLabel : undefined}
          accessibilityRole="button"
          accessibilityState={{ selected: picking }}
          // Derived from the current value rather than from the rendered one,
          // so two quick taps end where the finger left them (T10 convention).
          onPress={() => setPicking((current) => !current)}
          haptic="light"
          style={styles.pill}
        >
          <View
            style={styles.pillContent}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            {picking ? (
              <Close size={16} weight="bold" color={colors.inkSoft} />
            ) : (
              <Kudos
                size={16}
                weight="duotone"
                color={colors.forest}
                duotoneColor={colors.forest}
              />
            )}
            {bare ? (
              <Text variant="label" tone="inkSoft">
                {addLabel}
              </Text>
            ) : null}
          </View>
        </PressableScale>
      ) : null}

      {counts.length > 0 ? (
        <Text variant="caption" style={styles.summary}>
          {summary}
        </Text>
      ) : null}
    </View>
  );
}

function PillBody({
  emoji,
  count,
}: {
  readonly emoji: string;
  readonly count: number | null;
}): ReactElement {
  return (
    <View
      style={styles.pillContent}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Text variant="caption" style={styles.emoji}>
        {emoji}
      </Text>
      {count === null ? null : <Text variant="caption">{count}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs,
  },
  pill: {
    // No height of its own: `PressableScale` floors every target at 48 px
    // (spec §6), and a pill that set its own would undo that — the same call
    // `Chip` makes.
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    borderWidth: borderWidth.hairline,
    borderColor: colors.border,
    backgroundColor: colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillMine: {
    backgroundColor: colors.sage100,
    borderColor: colors.sage300,
  },
  pillContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  emoji: {
    // The emoji is the content of the pill, not a caption beside one.
    fontSize: 15,
    lineHeight: 20,
  },
  summary: {
    marginLeft: spacing.xs,
  },
});
