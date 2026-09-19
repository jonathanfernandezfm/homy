import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { colors } from '../../design/tokens';

/**
 * Botanical sprigs — the quiet half of the "cozy apothecary" language
 * (spec §6). They anchor screen bottoms and sit behind headers; they never
 * carry meaning, so every one of them is hidden from screen readers.
 *
 * All four are drawn here rather than imported as assets, so they take a colour
 * and a size like any other component and cost nothing to ship.
 */

export type SprigKind = 'olive' | 'fern' | 'berry' | 'lavender';

export const SPRIG_KINDS: readonly SprigKind[] = ['olive', 'fern', 'berry', 'lavender'];

export interface SprigProps {
  readonly kind?: SprigKind;
  readonly width?: number;
  readonly height?: number;
  /** Leaves. */
  readonly color?: string;
  /** Stem; slightly darker than the leaves by default. */
  readonly stemColor?: string;
  /** Berries and buds. */
  readonly accent?: string;
  readonly opacity?: number;
  /** Mirrors the sprig, for the other side of a header. */
  readonly flipped?: boolean;
}

interface ShapeProps {
  readonly color: string;
  readonly stemColor: string;
  readonly accent: string;
}

/** Alternating ovals along a gently bending stem. */
function Olive({ color, stemColor, accent }: ShapeProps): ReactElement {
  return (
    <G>
      <Path
        d="M6 94 C 20 70, 34 44, 58 12"
        stroke={stemColor}
        strokeWidth={2.6}
        strokeLinecap="round"
        fill="none"
      />
      <G fill={color}>
        <Ellipse cx={20} cy={72} rx={11} ry={6} transform="rotate(-24 20 72)" />
        <Ellipse cx={34} cy={74} rx={11} ry={6} transform="rotate(26 34 74)" />
        <Ellipse cx={30} cy={54} rx={10} ry={5.5} transform="rotate(-28 30 54)" />
        <Ellipse cx={44} cy={54} rx={10} ry={5.5} transform="rotate(22 44 54)" />
        <Ellipse cx={41} cy={36} rx={9} ry={5} transform="rotate(-32 41 36)" />
        <Ellipse cx={54} cy={34} rx={9} ry={5} transform="rotate(18 54 34)" />
        <Ellipse cx={57} cy={16} rx={7.5} ry={4.2} transform="rotate(-38 57 16)" />
      </G>
      <Circle cx={47} cy={64} r={3.4} fill={accent} opacity={0.75} />
      <Circle cx={26} cy={42} r={2.6} fill={accent} opacity={0.6} />
    </G>
  );
}

/** A frond: one arc with a comb of leaflets that shorten towards the tip. */
function Fern({ color, stemColor }: ShapeProps): ReactElement {
  const spine = 'M8 96 C 18 64, 30 34, 62 8';
  const leaflets = [
    { x: 16, y: 78, length: 16, rotate: -18 },
    { x: 22, y: 66, length: 15, rotate: -14 },
    { x: 28, y: 55, length: 13, rotate: -10 },
    { x: 35, y: 44, length: 11, rotate: -6 },
    { x: 43, y: 33, length: 9, rotate: 0 },
    { x: 52, y: 22, length: 7, rotate: 6 },
  ];
  return (
    <G>
      <Path d={spine} stroke={stemColor} strokeWidth={2.4} strokeLinecap="round" fill="none" />
      <G fill={color}>
        {leaflets.map((leaf) => (
          <G key={`${leaf.x}-${leaf.y}`}>
            <Ellipse
              cx={leaf.x - leaf.length / 2}
              cy={leaf.y}
              rx={leaf.length / 2}
              ry={3.2}
              transform={`rotate(${leaf.rotate - 16} ${leaf.x - leaf.length / 2} ${leaf.y})`}
            />
            <Ellipse
              cx={leaf.x + leaf.length / 2}
              cy={leaf.y}
              rx={leaf.length / 2}
              ry={3.2}
              transform={`rotate(${leaf.rotate + 16} ${leaf.x + leaf.length / 2} ${leaf.y})`}
            />
          </G>
        ))}
      </G>
    </G>
  );
}

/** Two leaves and a small cluster of fruit — the marigold/terracotta accent. */
function Berry({ color, stemColor, accent }: ShapeProps): ReactElement {
  return (
    <G>
      <Path
        d="M14 96 C 26 72, 36 48, 44 18"
        stroke={stemColor}
        strokeWidth={2.6}
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d="M40 46 C 56 40, 66 26, 68 12"
        stroke={stemColor}
        strokeWidth={2}
        strokeLinecap="round"
        fill="none"
      />
      <G fill={color}>
        <Path d="M30 68 C 16 66, 10 54, 16 44 C 28 46, 33 56, 30 68 Z" />
        <Path d="M36 50 C 50 48, 56 36, 51 26 C 39 29, 33 39, 36 50 Z" />
        <Path d="M46 78 C 60 78, 68 68, 64 57 C 52 59, 45 67, 46 78 Z" />
      </G>
      <G fill={accent}>
        <Circle cx={66} cy={14} r={5.2} />
        <Circle cx={75} cy={22} r={4.2} />
        <Circle cx={62} cy={25} r={3.6} />
      </G>
    </G>
  );
}

/** A spike of buds: the only sprig that reads well upright in a narrow gap. */
function Lavender({ color, stemColor, accent }: ShapeProps): ReactElement {
  const buds = [12, 22, 32, 42, 52, 62];
  return (
    <G>
      <Path
        d="M40 96 C 40 76, 40 54, 40 34"
        stroke={stemColor}
        strokeWidth={2.4}
        strokeLinecap="round"
        fill="none"
      />
      <G fill={accent} opacity={0.9}>
        {buds.map((y, index) => (
          <G key={y}>
            <Ellipse cx={40 - (index % 2 === 0 ? 7 : 0)} cy={y} rx={5.4} ry={3.4} />
            <Ellipse cx={40 + (index % 2 === 0 ? 0 : 7)} cy={y + 4} rx={5.4} ry={3.4} />
          </G>
        ))}
      </G>
      <G fill={color}>
        <Ellipse cx={28} cy={82} rx={12} ry={4} transform="rotate(-18 28 82)" />
        <Ellipse cx={52} cy={86} rx={12} ry={4} transform="rotate(16 52 86)" />
      </G>
    </G>
  );
}

const SHAPES: Readonly<Record<SprigKind, (props: ShapeProps) => ReactElement>> = {
  olive: Olive,
  fern: Fern,
  berry: Berry,
  lavender: Lavender,
};

export function Sprig({
  kind = 'olive',
  width = 72,
  height = 96,
  color = colors.sage500,
  stemColor = colors.sage700,
  accent = colors.marigold,
  opacity = 0.8,
  flipped = false,
}: SprigProps): ReactElement {
  const Shape = SHAPES[kind];
  return (
    // Purely decorative: never announced, never focusable, never touchable. The
    // props sit on the `View` because react-native-svg passes unknown props
    // through to the DOM element on web (see `cat.tsx`).
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      // `pointerEvents` belongs in the style object; the prop is deprecated.
      style={styles.wrapper}
    >
      <Svg width={width} height={height} viewBox="0 0 80 100" opacity={opacity}>
        <G transform={flipped ? 'translate(80, 0) scale(-1, 1)' : undefined}>
          <Shape color={color} stemColor={stemColor} accent={accent} />
        </G>
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    pointerEvents: 'none',
  },
});
