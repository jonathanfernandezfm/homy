import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, Pattern, Rect } from 'react-native-svg';
import { colors, PAPER_GRAIN_OPACITY } from '../../design/tokens';

/**
 * The paper texture every screen sits on (spec §6, "Texture"). A tiled SVG
 * pattern rather than a bitmap: it costs no asset, scales to any density, and
 * the tile is small enough that the native renderer repeats it once and reuses
 * the result.
 *
 * It is drawn *over* the background, under the content, at ~6 % opacity — just
 * enough to stop a large flat area from looking like a screen.
 */

const TILE = 24;

export interface PaperGrainProps {
  readonly opacity?: number;
  readonly color?: string;
}

export function PaperGrain({
  opacity = PAPER_GRAIN_OPACITY,
  color = colors.inkFaint,
}: PaperGrainProps): ReactElement {
  return (
    <View
      // `pointerEvents` belongs in the style object; the prop is deprecated.
      style={[StyleSheet.absoluteFill, styles.overlay]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width="100%" height="100%" opacity={opacity}>
        <Defs>
          <Pattern
            id="hofy-paper-grain"
            x={0}
            y={0}
            width={TILE}
            height={TILE}
            patternUnits="userSpaceOnUse"
          >
            {/* Irregular specks — a regular grid would read as a screen door. */}
            <G fill={color}>
              <Circle cx={3} cy={5} r={0.9} />
              <Circle cx={11} cy={2} r={0.6} />
              <Circle cx={19} cy={7} r={0.8} />
              <Circle cx={7} cy={13} r={0.5} />
              <Circle cx={16} cy={16} r={0.9} />
              <Circle cx={22} cy={20} r={0.6} />
              <Circle cx={2} cy={21} r={0.7} />
              <Circle cx={13} cy={22} r={0.5} />
            </G>
            {/* Two faint fibres, the thing that makes it read as paper. */}
            <G stroke={color} strokeWidth={0.4} opacity={0.6}>
              <Line x1={0} y1={9} x2={TILE} y2={11} />
              <Line x1={0} y1={18} x2={TILE} y2={17} />
            </G>
          </Pattern>
        </Defs>
        <Rect x={0} y={0} width="100%" height="100%" fill="url(#hofy-paper-grain)" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    pointerEvents: 'none',
  },
});
