import {
  Children,
  isValidElement,
  type ReactElement,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  type LayoutChangeEvent,
  Platform,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { contentInnerWidth, gridTracks } from '../../design/layout';
import { spacing } from '../../design/tokens';

export interface TileGridProps {
  readonly children: ReactNode;
  /** The narrowest a column may be; below it the grid drops a column. */
  readonly minColumnWidth: number;
  readonly gap?: number;
  /** Caps the count where more columns than items would read as a table. */
  readonly maxColumns?: number;
  /**
   * What a cell does with a tile narrower than its column. `stretch` lets the
   * tile take the whole track (a quick-log tile, whose caption wants the room);
   * `center` keeps a fixed square a fixed square (an icon swatch) and centres it.
   */
  readonly align?: 'stretch' | 'center';
  readonly testID?: string;
}

/**
 * The one grid in Homy: it measures itself, decides how many columns of at
 * least `minColumnWidth` fit, and lays its children out on those exact tracks.
 *
 * It exists because `flexWrap` plus a fixed tile width is a trap. Three 88 px
 * tiles in a 380 px row leave 92 px of paper on the right that looks exactly
 * like a fourth tile failed to load — which is the bug the owner reported, on
 * five different screens at once. Here the arithmetic happens once
 * (`design/layout.ts`, and tested there), the row always fills, and the last
 * row stays left-aligned on the same tracks as the rows above it.
 *
 * **Nothing about the window is read on the first render on web.** The web
 * build is server-rendered and then hydrated, and the server has no window to
 * measure: a first client render that knew how wide the phone was would not
 * match the HTML it is hydrating, and React tears the whole tree down over it.
 * So on web the grid renders as an empty row until it is mounted, and then
 * takes the window as a seed and `onLayout` as the truth. On a device there is
 * no server render to match, so the seed is there on the very first frame and
 * nothing is ever drawn at the wrong size.
 */
export function TileGrid({
  children,
  minColumnWidth,
  gap = spacing.md,
  maxColumns,
  align = 'stretch',
  testID,
}: TileGridProps): ReactElement {
  const window = useWindowDimensions();
  const [measured, setMeasured] = useState<number | null>(null);
  // `false` on web for exactly one render — the one that has to match the HTML
  // the server sent — and always `true` where there is no server.
  const [mounted, setMounted] = useState(Platform.OS !== 'web');

  useEffect(() => {
    if (!mounted) setMounted(true);
  }, [mounted]);

  const seed = mounted ? contentInnerWidth(window.width) : null;
  const available = measured ?? seed;

  const tracks = useMemo(
    () => gridTracks(available ?? 0, { minColumnWidth, gap, maxColumns }),
    [available, gap, maxColumns, minColumnWidth],
  );

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    // Floored, never rounded: half a pixel of optimism is a row that wraps one
    // tile early on the web build.
    const next = Math.floor(event.nativeEvent.layout.width);
    setMeasured((current) => (current === next ? current : next));
  }, []);

  const cells = available === null ? [] : Children.toArray(children);

  return (
    <View style={[styles.grid, { gap }]} onLayout={onLayout} testID={testID}>
      {cells.map((cell, index) => (
        <View
          key={isValidElement(cell) ? (cell.key ?? index) : index}
          style={[
            { width: tracks.widths[index % tracks.columns] ?? 0 },
            align === 'center' ? styles.center : null,
          ]}
        >
          {cell}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignSelf: 'stretch',
  },
  center: {
    alignItems: 'center',
  },
});
