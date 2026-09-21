import type { ReactElement } from 'react';
import { Image, type ImageSourcePropType, StyleSheet, View } from 'react-native';

/**
 * Botanical sprigs — the quiet half of the "cozy apothecary" language
 * (spec §6). They anchor screen bottoms and sit behind headers; they never
 * carry meaning, so every one of them is hidden from screen readers.
 *
 * Six painted stems, one PNG each under `assets/botanicals/`. They replaced the
 * four hand-drawn SVGs, which took `color`/`stemColor`/`accent`; a painting has
 * its own greens, so those props are gone. `width`/`height` still describe the
 * box the stem is fitted into rather than the stem itself: every file is
 * trimmed to its own art and 512 px on the long side, so the aspect ratios
 * differ (a lavender spike is narrow, an olive branch is broad) and
 * `resizeMode="contain"` is what keeps each one upright and unsquashed inside
 * whatever box the caller asked for.
 *
 * Painted stems carry more ink than a flat sage tint did, so the callers ask
 * for less `opacity` than they used to — see `ui/organisms/screen.tsx`.
 */

export type SprigKind = 'sprig' | 'eucalyptus' | 'lavender' | 'fern' | 'olive' | 'chamomile';

export const SPRIG_KINDS: readonly SprigKind[] = [
  'sprig',
  'eucalyptus',
  'lavender',
  'fern',
  'olive',
  'chamomile',
];

export interface SprigProps {
  readonly kind?: SprigKind;
  /** The box to fit the stem into, not the stem's own size. */
  readonly width?: number;
  readonly height?: number;
  readonly opacity?: number;
  /** Mirrors the sprig, for the other side of a header. */
  readonly flipped?: boolean;
}

/** Literal paths: Metro resolves an asset from the string, not from a variable. */
const SPRIG_ART: Readonly<Record<SprigKind, ImageSourcePropType>> = {
  sprig: require('../../../assets/botanicals/sprig.png'),
  eucalyptus: require('../../../assets/botanicals/eucalyptus.png'),
  lavender: require('../../../assets/botanicals/lavender.png'),
  fern: require('../../../assets/botanicals/fern.png'),
  olive: require('../../../assets/botanicals/olive.png'),
  chamomile: require('../../../assets/botanicals/chamomile.png'),
};

export function Sprig({
  kind = 'olive',
  width = 72,
  height = 96,
  opacity = 0.8,
  flipped = false,
}: SprigProps): ReactElement {
  return (
    // Purely decorative: never announced, never focusable, never touchable.
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      // `pointerEvents` belongs in the style object; the prop is deprecated.
      style={styles.wrapper}
    >
      <Image
        source={SPRIG_ART[kind]}
        style={[{ width, height, opacity }, flipped ? styles.flipped : null]}
        resizeMode="contain"
        accessibilityIgnoresInvertColors
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    pointerEvents: 'none',
  },
  flipped: {
    transform: [{ scaleX: -1 }],
  },
});
