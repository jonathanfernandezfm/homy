import type { ReactElement } from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import { colors, radius, spacing } from '../../design/tokens';
import { readWidgetSnapshotFromStore } from './widget-snapshot-store';
import { buildWidgetModel, type WidgetModel, type WidgetTile } from './widget-view-model';

/**
 * The Android home-screen widget, drawn (spec §6).
 *
 * **Native only.** It imports `react-native-android-widget`, so nothing that the
 * web bundle can reach may import it — which is why it is pulled in by
 * `lib/home-screen.ts` and the headless task handler, both of which have a
 * `.web` twin that does not.
 *
 * This is not React Native. Android widgets are `RemoteViews`: a small, fixed
 * vocabulary of views the launcher process is allowed to inflate, with no
 * measurement pass and no gestures. The library maps a handful of components
 * onto it, and what is not in that vocabulary simply does not exist —
 * no `phosphor-react-native` icons (they are React components, and there is
 * nothing here to render them into; the same wall the printed sticker sheet ran
 * into in T10), no paper-grain texture, no springy press.
 *
 * So the tiles are the palette's own squircle tints carrying the chore's name
 * and its points, which is the part that matters: which chore, and what it is
 * worth. Each tile is one `OPEN_URI` click straight to
 * `homy://log/<choreId>?source=widget`, so the launcher opens the app on the
 * success moment and no headless code ever has to hold a session.
 */

/** Padding is in dp here; `spacing` is the same rhythm the app is drawn on. */
export function QuickLogWidget({ model }: { readonly model: WidgetModel }): ReactElement {
  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        flexDirection: 'column',
        backgroundColor: colors.paper,
        borderRadius: radius.md,
        padding: spacing.md,
      }}
    >
      <TextWidget
        text={model.title}
        maxLines={1}
        style={{ fontSize: 13, fontWeight: '700', color: colors.forest, marginBottom: spacing.sm }}
      />

      {model.emptyLabel === null ? null : (
        <FlexWidget
          // The empty widget still opens the app: a tap has to do *something*,
          // and the thing to do about "nothing to show" is to go and look.
          clickAction="OPEN_APP"
          style={{ flex: 1, justifyContent: 'center', width: 'match_parent' }}
        >
          <TextWidget text={model.emptyLabel} style={{ fontSize: 13, color: colors.inkSoft }} />
        </FlexWidget>
      )}

      {model.rows.map((row, index) => (
        <FlexWidget
          // Rows are positional and never reordered within one render.
          // biome-ignore lint/suspicious/noArrayIndexKey: a row has no identity
          key={index}
          style={{ flex: 1, flexDirection: 'row', width: 'match_parent' }}
        >
          {row.map((tile) => (
            <Tile key={tile.choreId} tile={tile} />
          ))}
        </FlexWidget>
      ))}
    </FlexWidget>
  );
}

function Tile({ tile }: { readonly tile: WidgetTile }): ReactElement {
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: tile.uri }}
      accessibilityLabel={tile.accessibilityLabel}
      style={{
        flex: 1,
        height: 'match_parent',
        flexDirection: 'column',
        justifyContent: 'center',
        backgroundColor: tile.background,
        borderRadius: radius.sm,
        padding: spacing.sm,
        margin: spacing.xs,
      }}
    >
      <TextWidget
        text={tile.name}
        maxLines={2}
        style={{ fontSize: 12, fontWeight: '600', color: tile.foreground }}
      />
      <TextWidget
        text={tile.pointsLabel}
        maxLines={1}
        style={{ fontSize: 11, color: tile.foreground }}
      />
    </FlexWidget>
  );
}

/** The current picture, read from the snapshot the app wrote. */
export async function renderQuickLogWidget(): Promise<ReactElement> {
  return <QuickLogWidget model={buildWidgetModel(await readWidgetSnapshotFromStore())} />;
}
