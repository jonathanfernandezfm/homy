import type { ReactionEmoji } from '@homy/domain';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { borderWidth, colors, radius, shadows, spacing } from '../../design/tokens';
import { IconTile } from '../../ui/atoms/icon-tile';
import { PointsBadge } from '../../ui/atoms/points-badge';
import { PressableScale } from '../../ui/atoms/pressable-scale';
import { Text } from '../../ui/atoms/text';
import { uiIcons } from '../../ui/icons/registry';
import type { EmojiCount } from './feed-model';
import { KudosBar, type KudosOption } from './kudos-bar';

export interface FeedKudosModel {
  readonly options: readonly KudosOption[];
  readonly counts: readonly EmojiCount[];
  readonly mine: ReactionEmoji | null;
  readonly canReact: boolean;
  readonly summary: string;
  readonly addLabel: string;
  readonly openLabel: string;
  readonly closeLabel: string;
  readonly addHint: string;
  readonly removeHint: string;
  readonly onTap: (emoji: ReactionEmoji) => void;
}

export interface FeedUndoModel {
  readonly label: string;
  readonly hint: string;
  readonly busy: boolean;
  readonly onUndo: () => void;
}

export interface FeedEntryProps {
  readonly iconKey: string;
  /** Already translated. */
  readonly choreName: string;
  /** "Ana · 14:32", or the pass sentence. */
  readonly meta: string;
  /** "Scanned", when the log did not come from a tap on Home. */
  readonly source?: string | null;
  /** Signed: what the entry added to, or took from, somebody's balance. */
  readonly points: number;
  readonly pointsLabel: string;
  /** The whole entry as one sentence, for a screen reader. */
  readonly readout: string;
  /** Only logs can be thanked or taken back. */
  readonly kudos?: FeedKudosModel | null;
  readonly undo?: FeedUndoModel | null;
  /** Position in the list, which decides the icon tile's tint. */
  readonly index?: number;
  readonly testID?: string;
}

/**
 * One line of the household's story: a chore somebody did, or a turn somebody
 * paid to hand on.
 *
 * Unlike a Today card, an entry is not a button — it has already happened, and
 * there is nothing to do to it as a whole. What it carries instead are the two
 * things you can still do *about* it: say thanks, and (if it is yours and the
 * day is not up) take it back.
 *
 * The text block is one accessibility node carrying the whole sentence, and the
 * kudos and undo controls are their own; a feed row read out as six separate
 * fragments is a feed nobody listens to twice.
 */
export function FeedEntry({
  iconKey,
  choreName,
  meta,
  source,
  points,
  pointsLabel,
  readout,
  kudos,
  undo,
  index = 0,
  testID,
}: FeedEntryProps): ReactElement {
  const Undo = uiIcons.undo;

  return (
    <View style={[styles.card, shadows.soft]} testID={testID}>
      <View style={styles.head}>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={styles.leading}
        >
          <IconTile iconKey={iconKey} index={index} size="sm" accessibilityLabel={choreName} />
        </View>

        <View accessible accessibilityRole="text" accessibilityLabel={readout} style={styles.text}>
          <Text variant="bodyStrong" numberOfLines={2} importantForAccessibility="no">
            {choreName}
          </Text>
          <Text variant="caption" numberOfLines={2} importantForAccessibility="no">
            {meta}
          </Text>
          {source === null || source === undefined ? null : (
            <Text variant="caption" tone="inkFaint" importantForAccessibility="no">
              {source}
            </Text>
          )}
        </View>

        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={styles.trailing}
        >
          <PointsBadge
            points={points}
            signed={points > 0}
            size="sm"
            tone={points < 0 ? 'quiet' : 'marigold'}
            accessibilityLabel={pointsLabel}
          />
        </View>
      </View>

      {kudos === null || kudos === undefined ? null : (
        <KudosBar
          options={kudos.options}
          counts={kudos.counts}
          mine={kudos.mine}
          canReact={kudos.canReact}
          onTap={kudos.onTap}
          addLabel={kudos.addLabel}
          openLabel={kudos.openLabel}
          closeLabel={kudos.closeLabel}
          addHint={kudos.addHint}
          removeHint={kudos.removeHint}
          summary={kudos.summary}
          testID={testID === undefined ? undefined : `${testID}-kudos`}
        />
      )}

      {undo === null || undo === undefined ? null : (
        <PressableScale
          testID={testID === undefined ? undefined : `${testID}-undo`}
          accessibilityLabel={undo.label}
          accessibilityHint={undo.hint}
          accessibilityRole="button"
          accessibilityState={{ busy: undo.busy }}
          disabled={undo.busy}
          onPress={undo.onUndo}
          haptic="medium"
          style={styles.undo}
        >
          <View
            style={styles.undoContent}
            accessibilityElementsHidden
            importantForAccessibility="no"
          >
            <Undo size={16} weight="bold" color={colors.inkSoft} />
            <Text variant="label" tone="inkSoft">
              {undo.label}
            </Text>
          </View>
        </PressableScale>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor: colors.paperRaised,
    borderRadius: radius.md,
    borderWidth: borderWidth.hairline,
    borderColor: colors.border,
    alignSelf: 'stretch',
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  leading: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
    gap: 2,
  },
  trailing: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  undo: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    justifyContent: 'center',
  },
  undoContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
});
