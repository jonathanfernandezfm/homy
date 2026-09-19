import type { ReactElement } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { colors } from '../../design/tokens';

/**
 * Homy's mascot: an original black cat, drawn from scratch as a handful of
 * geometric curves. Three poses cover every place the product needs one
 * (spec §6):
 *
 * - `peeking`   — onboarding and headers; the cat leans in over an edge.
 * - `sitting`   — the success moment; eyes closed, pleased with you.
 * - `sleeping`  — empty states; nothing is waiting, so neither is the cat.
 *
 * Deliberately **not** modelled on any existing character, film or studio.
 * The shapes are circles, ellipses and quadratic curves; the bow is the only
 * accessory and it is terracotta because that is a token we already own.
 */

export type MascotPose = 'peeking' | 'sitting' | 'sleeping';

export const MASCOT_POSES: readonly MascotPose[] = ['peeking', 'sitting', 'sleeping'];

export interface CatMascotProps {
  readonly pose?: MascotPose;
  readonly size?: number;
  /** Coat colour; the default is the `cat` token. */
  readonly color?: string;
  /** Eyes, muzzle and highlights — whatever the cat is sitting on. */
  readonly accent?: string;
  /** The bow. Pass `null` to leave it off. */
  readonly bow?: string | null;
  readonly title?: string;
}

interface PoseProps {
  readonly color: string;
  readonly accent: string;
  readonly bow: string | null;
}

/** Ears are the same wedge twice, mirrored, so the head stays symmetrical. */
function Ears({ color, accent }: { color: string; accent: string }): ReactElement {
  return (
    <G>
      <Path d="M30 22 L26 2 L46 13 Z" fill={color} />
      <Path d="M70 22 L74 2 L54 13 Z" fill={color} />
      <Path d="M33 20 L31 9 L41 15 Z" fill={accent} opacity={0.35} />
      <Path d="M67 20 L69 9 L59 15 Z" fill={accent} opacity={0.35} />
    </G>
  );
}

function Whiskers({ accent }: { accent: string }): ReactElement {
  return (
    <G stroke={accent} strokeWidth={1.6} strokeLinecap="round" opacity={0.55}>
      <Path d="M36 42 L20 39" />
      <Path d="M36 45 L21 46" />
      <Path d="M64 42 L80 39" />
      <Path d="M64 45 L79 46" />
    </G>
  );
}

function Muzzle({ accent }: { accent: string }): ReactElement {
  return (
    <G>
      <Path d="M46 40 L54 40 L50 45 Z" fill={accent} />
      <Path
        d="M50 45 L50 48"
        stroke={accent}
        strokeWidth={1.6}
        strokeLinecap="round"
        opacity={0.7}
      />
    </G>
  );
}

function Bow({ bow }: { bow: string | null }): ReactElement | null {
  if (bow === null) return null;
  return (
    <G>
      <Path d="M50 60 L38 53 L38 67 Z" fill={bow} />
      <Path d="M50 60 L62 53 L62 67 Z" fill={bow} />
      <Circle cx={50} cy={60} r={4} fill={bow} />
    </G>
  );
}

/** Leaning in over an edge, both paws hooked on it. */
function Peeking({ color, accent, bow }: PoseProps): ReactElement {
  return (
    <G>
      <Ears color={color} accent={accent} />
      <Circle cx={50} cy={40} r={26} fill={color} />
      <Circle cx={41} cy={38} r={4.2} fill={accent} />
      <Circle cx={59} cy={38} r={4.2} fill={accent} />
      <Circle cx={42.4} cy={39} r={1.8} fill={color} />
      <Circle cx={60.4} cy={39} r={1.8} fill={color} />
      <Muzzle accent={accent} />
      <Whiskers accent={accent} />
      <Bow bow={bow} />
      {/* The edge the cat is hanging over, and the two paws hooked on it. */}
      <Path d="M24 70 h16 a8 8 0 0 1 0 16 h-16 Z" fill={color} />
      <Path d="M60 70 h16 a8 8 0 0 1 0 16 h-16 Z" fill={color} />
      <Path d="M8 78 L92 78" stroke={color} strokeWidth={3} strokeLinecap="round" opacity={0.18} />
    </G>
  );
}

/** Sat upright, tail curled around the front, eyes shut in a small smile. */
function Sitting({ color, accent, bow }: PoseProps): ReactElement {
  return (
    <G>
      {/* Tail first so it reads as coming from behind the body. */}
      <Path
        d="M74 88 C 92 88, 96 68, 86 56"
        stroke={color}
        strokeWidth={9}
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d="M50 44 C 30 44, 23 64, 23 79 C 23 89, 34 94, 50 94 C 66 94, 77 89, 77 79 C 77 64, 70 44, 50 44 Z"
        fill={color}
      />
      {/* Front paws resting side by side. */}
      <Ellipse cx={40} cy={90} rx={9} ry={5} fill={accent} opacity={0.18} />
      <Ellipse cx={60} cy={90} rx={9} ry={5} fill={accent} opacity={0.18} />
      <Ears color={color} accent={accent} />
      <Circle cx={50} cy={36} r={24} fill={color} />
      {/* Closed, contented eyes: two upward arcs. */}
      <Path
        d="M37 35 Q42 29 47 35"
        stroke={accent}
        strokeWidth={2.4}
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d="M53 35 Q58 29 63 35"
        stroke={accent}
        strokeWidth={2.4}
        strokeLinecap="round"
        fill="none"
      />
      <Muzzle accent={accent} />
      <Whiskers accent={accent} />
      <Bow bow={bow} />
    </G>
  );
}

/** Curled into a comma, tail over the nose. Used where nothing is waiting. */
function Sleeping({ color, accent, bow }: PoseProps): ReactElement {
  return (
    <G>
      <Ellipse cx={50} cy={68} rx={38} ry={24} fill={color} />
      {/* Tail wrapping the front of the curl. */}
      <Path
        d="M14 70 C 22 90, 56 96, 78 84"
        stroke={color}
        strokeWidth={9}
        strokeLinecap="round"
        fill="none"
      />
      <G>
        <Path d="M50 52 L46 36 L62 44 Z" fill={color} />
        <Path d="M70 54 L78 40 L80 56 Z" fill={color} />
        <Circle cx={66} cy={60} r={17} fill={color} />
        {/* Sleeping eyes: flat lines, not arcs. */}
        <Path
          d="M58 58 L65 58"
          stroke={accent}
          strokeWidth={2.2}
          strokeLinecap="round"
          opacity={0.8}
        />
        <Path
          d="M70 58 L77 58"
          stroke={accent}
          strokeWidth={2.2}
          strokeLinecap="round"
          opacity={0.8}
        />
        <Path d="M63 65 L71 65 L67 69 Z" fill={accent} opacity={0.85} />
      </G>
      {bow !== null ? <Circle cx={40} cy={56} r={4} fill={bow} /> : null}
      {/* Two small sleep marks, drawn rather than typed, so they need no font. */}
      <G stroke={color} strokeWidth={2.4} strokeLinecap="round" fill="none" opacity={0.6}>
        <Path d="M14 30 L24 30 L14 40 L24 40" />
        <Path d="M28 14 L35 14 L28 21 L35 21" />
      </G>
    </G>
  );
}

const POSES: Readonly<Record<MascotPose, (props: PoseProps) => ReactElement>> = {
  peeking: Peeking,
  sitting: Sitting,
  sleeping: Sleeping,
};

export function CatMascot({
  pose = 'sitting',
  size = 120,
  color = colors.cat,
  accent = colors.paper,
  bow = colors.terracotta,
  title,
}: CatMascotProps): ReactElement {
  const Pose = POSES[pose];
  const decorative = title === undefined;
  return (
    // The accessibility props live on a `View`, not on the `Svg`: react-native-svg
    // forwards anything it does not recognise straight to the DOM element on
    // web, and React then warns about every React Native-only prop.
    // Decorative unless the caller gave it a name.
    <View
      accessible={!decorative}
      accessibilityRole={decorative ? undefined : 'image'}
      accessibilityLabel={title}
      accessibilityElementsHidden={decorative}
      importantForAccessibility={decorative ? 'no-hide-descendants' : 'yes'}
    >
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Pose color={color} accent={accent} bow={bow} />
      </Svg>
    </View>
  );
}
