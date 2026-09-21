import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { borderWidth, colors } from '../../design/tokens';
import { QrCode } from '../../ui/atoms/qr-code';
import { Text } from '../../ui/atoms/text';
import type { StickerItem } from './sticker-document';
import {
  paginate,
  type SheetLayout,
  STICKER_NAME_LINES,
  sheetLayout,
  slotPosition,
  stickerParts,
} from './sticker-sheet';

export interface StickerPreviewProps {
  readonly items: readonly StickerItem[];
  /** How wide the preview may be on screen, in pixels. */
  readonly width: number;
  readonly layout?: SheetLayout;
  readonly testID?: string;
}

/**
 * The sheet as it will print, scaled to fit the screen.
 *
 * One set of numbers drives both: this reads the same `sheetLayout()` the print
 * document does and multiplies every millimetre by the same factor, so what is
 * looked at here is what comes out of the printer rather than a drawing of it.
 * The only thing that is genuinely different is the renderer — `react-native-svg`
 * here, an inline `<svg>` there — and both take their geometry from
 * `qr-code.ts`.
 */
export function StickerPreview({
  items,
  width,
  layout = sheetLayout(),
  testID,
}: StickerPreviewProps): ReactElement {
  const scale = width / layout.page.width;
  const parts = stickerParts(layout.sticker);
  /**
   * A page is identified by the sticker it starts with: its index would be
   * stable too, but unticking the first chore then shifts every later page's
   * contents under an unchanged key, which is exactly the case React reuses the
   * wrong subtree for.
   */
  const pages = paginate(items, layout.perPage).map((page, index) => ({
    index,
    items: page,
    key: page[0]?.payload ?? `page-${index}`,
  }));

  return (
    <View style={styles.stack} testID={testID}>
      {pages.map(({ index: pageIndex, items: page, key }) => (
        <View
          key={key}
          style={[styles.page, { width, height: layout.page.height * scale }]}
          testID={`sticker-page-${pageIndex}`}
        >
          {page.map((item, index) => {
            const position = slotPosition(index, layout);
            return (
              <View
                key={item.payload}
                style={[
                  styles.sticker,
                  {
                    left: position.x * scale,
                    top: position.y * scale,
                    width: layout.sticker * scale,
                    height: layout.sticker * scale,
                    padding: parts.padding * scale,
                    borderRadius: layout.sticker * 0.12 * scale,
                  },
                ]}
              >
                <QrCode
                  value={item.payload}
                  size={parts.qr * scale}
                  light={null}
                  accessibilityLabel={item.name}
                />
                <View style={[styles.caption, { height: parts.caption * scale }]}>
                  {/*
                   * The name is drawn at the sheet's own type size scaled down,
                   * not at the app's caption size: a 12 px line inside a
                   * caption band that is 20 px tall on a 360 px phone loses its
                   * second line to the cut guide, which is a picture of a sheet
                   * that will not print that way. Two lines, then an ellipsis —
                   * never half a line.
                   */}
                  <Text
                    variant="caption"
                    align="center"
                    numberOfLines={STICKER_NAME_LINES}
                    tone="ink"
                    style={{
                      fontSize: parts.nameFontSize * scale,
                      lineHeight: parts.nameLineHeight * scale,
                    }}
                  >
                    {item.name}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: 16,
    alignItems: 'center',
  },
  page: {
    // White, not `paper`: this is a picture of a sheet of printer paper, and
    // tinting it would lie about how the stickers will look once cut out.
    backgroundColor: '#FFFFFF',
    borderWidth: borderWidth.hairline,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  sticker: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'flex-start',
    borderWidth: borderWidth.hairline,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
  },
  caption: {
    alignSelf: 'stretch',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
