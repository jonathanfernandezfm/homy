import type { ReactElement } from 'react';
import { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { colors } from '../../design/tokens';
import {
  QR_QUIET_ZONE,
  type QrErrorCorrection,
  qrMatrix,
  qrPathData,
  qrViewBoxSize,
} from '../../features/stickers/qr-code';

export interface QrCodeProps {
  /** Usually `buildQrPayload(API_URL, chore.qrToken)`. */
  readonly value: string;
  /** Side of the drawn square, in device-independent pixels. */
  readonly size: number;
  readonly dark?: string;
  /** `null` leaves the quiet zone transparent. */
  readonly light?: string | null;
  readonly errorCorrection?: QrErrorCorrection;
  readonly quietZone?: number;
  /** Required: a QR is an image, and an image with no alt text says nothing. */
  readonly accessibilityLabel: string;
  readonly testID?: string;
}

/**
 * A chore's sticker, drawn.
 *
 * All the geometry belongs to `features/stickers/qr-code.ts`, which is pure and
 * tested; this is the twenty lines that put it on screen. One `<Path>` covers
 * every dark module — a version-6 symbol has about 1 200 of them, and a
 * `<Rect>` each is what turns a sheet of twelve stickers into fourteen thousand
 * nodes.
 *
 * `react-native-svg` renders the same element on a phone and in the browser
 * preview, so what is reviewed on screen is what the printed sheet draws.
 */
export function QrCode({
  value,
  size,
  dark = colors.ink,
  light = colors.paperRaised,
  errorCorrection,
  quietZone = QR_QUIET_ZONE,
  accessibilityLabel,
  testID,
}: QrCodeProps): ReactElement {
  // Encoding is the expensive half and depends on nothing but these two.
  const symbol = useMemo(() => {
    const matrix = qrMatrix(value, errorCorrection);
    return { path: qrPathData(matrix), extent: qrViewBoxSize(matrix, quietZone) };
  }, [errorCorrection, quietZone, value]);

  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
    >
      {/*
       * The quiet zone is the `viewBox`'s origin, not a translated `<G>`. The
       * group's `translateX`/`translateY` are react-native-svg's own props and
       * the web renderer hands them straight to the DOM, where React refuses
       * them — one console error per sticker, twelve per printed sheet, behind
       * a dev overlay covering the screen being reviewed. Shifting the frame
       * instead is plain SVG and draws the same symbol everywhere.
       */}
      <Svg
        width={size}
        height={size}
        viewBox={`${-quietZone} ${-quietZone} ${symbol.extent} ${symbol.extent}`}
      >
        {light === null ? null : (
          <Rect
            x={-quietZone}
            y={-quietZone}
            width={symbol.extent}
            height={symbol.extent}
            fill={light}
          />
        )}
        <Path d={symbol.path} fill={dark} />
      </Svg>
    </View>
  );
}
