import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { CHORE_COLUMN_MIN_WIDTH, contentInnerWidth } from '../../design/layout';
import { spacing } from '../../design/tokens';
import { Button } from '../../ui/atoms/button';
import { Skeleton } from '../../ui/atoms/skeleton';
import { Text } from '../../ui/atoms/text';
import { uiIcons } from '../../ui/icons/registry';
import { BackLink } from '../../ui/molecules/back-link';
import { EmptyState } from '../../ui/molecules/empty-state';
import { InlineNotice } from '../../ui/molecules/inline-notice';
import { SectionHeader } from '../../ui/molecules/section-header';
import { SelectableTile } from '../../ui/molecules/selectable-tile';
import { Screen } from '../../ui/organisms/screen';
import { TileGrid } from '../../ui/organisms/tile-grid';
import type { StickerItem } from './sticker-document';
import { StickerPreview } from './sticker-preview';

/**
 * "Sticker sheet", drawn: pick the chores, look at the sheet, print it.
 *
 * The preview is not a nicety. Printing is the one thing in Hofy that costs
 * paper and cannot be undone, and twelve stickers a sheet means the difference
 * between picking twelve chores and thirteen is a second sheet with one sticker
 * on it — which is exactly what the count under the picker says out loud.
 */

export interface StickerChoiceModel {
  readonly key: string;
  readonly iconKey: string;
  /** Translated. */
  readonly name: string;
  readonly selected: boolean;
  readonly onToggle: () => void;
}

export interface StickersViewProps {
  readonly state: 'loading' | 'error' | 'ready';
  readonly choices: readonly StickerChoiceModel[];
  readonly items: readonly StickerItem[];
  /** "2 A4 sheets", already worded. */
  readonly sheetsLabel: string;
  readonly selectedLabel: string;
  readonly canPrint: boolean;
  readonly failure: string | null;
  readonly onBack: () => void;
  readonly onSelectAll: () => void;
  readonly onClear: () => void;
  readonly onPrint: () => void;
  readonly onRetry: () => void;
}

export function StickersView({
  state,
  choices,
  items,
  sheetsLabel,
  selectedLabel,
  canPrint,
  failure,
  onBack,
  onSelectAll,
  onClear,
  onPrint,
  onRetry,
}: StickersViewProps): ReactElement {
  const { t } = useTranslation();
  /**
   * How wide the sheet may be drawn: the content column, which is the window
   * capped at the reading width and less `Screen`'s own horizontal padding.
   *
   * Derived rather than measured with `onLayout`. An A4 page is the tallest
   * thing in the app and it is laid out from this number, so a first frame at
   * zero width is a first frame with no preview in it — and a measurement that
   * never resolves is a preview that never appears at all.
   */
  const previewWidth = contentInnerWidth(useWindowDimensions().width);

  return (
    <Screen sprig="olive" testID="screen-stickers">
      <View style={styles.page}>
        <BackLink label={t('common.back')} onPress={onBack} testID="stickers-back" />

        <SectionHeader title={t('stickers.title')} caption={t('stickers.caption')} />
        <Text variant="body" tone="inkSoft">
          {t('stickers.body')}
        </Text>

        {canPrint ? null : (
          <InlineNotice
            tone="info"
            title={t('stickers.unsupportedTitle')}
            message={t('stickers.unsupportedBody')}
            testID="stickers-unsupported"
          />
        )}

        {failure === null ? null : (
          <InlineNotice message={failure} tone="danger" testID="stickers-failure" />
        )}

        {state === 'loading' ? <Skeleton height={120} radiusToken="md" /> : null}

        {state === 'error' ? (
          <View style={styles.section}>
            <InlineNotice tone="danger" message={t('chores.loadFailed')} testID="stickers-error" />
            <Button label={t('common.retry')} onPress={onRetry} variant="secondary" />
          </View>
        ) : null}

        {state === 'ready' && choices.length === 0 ? (
          <EmptyState
            title={t('stickers.noChoresTitle')}
            body={t('stickers.noChoresBody')}
            pose="peeking"
            sprig={null}
            testID="stickers-no-chores"
          />
        ) : null}

        {state === 'ready' && choices.length > 0 ? (
          <>
            <View style={styles.section}>
              <SectionHeader
                title={t('stickers.pickTitle')}
                action={
                  <View style={styles.headerActions}>
                    <Button
                      label={t('stickers.selectAll')}
                      onPress={onSelectAll}
                      variant="ghost"
                      testID="stickers-select-all"
                    />
                    <Button
                      label={t('stickers.clearAll')}
                      onPress={onClear}
                      variant="ghost"
                      testID="stickers-clear"
                    />
                  </View>
                }
              />
              <TileGrid minColumnWidth={CHORE_COLUMN_MIN_WIDTH} testID="stickers-choices">
                {choices.map((choice, index) => (
                  <SelectableTile
                    key={choice.key}
                    iconKey={choice.iconKey}
                    label={choice.name}
                    index={index}
                    selected={choice.selected}
                    onToggle={choice.onToggle}
                    testID={`sticker-choice-${choice.key}`}
                  />
                ))}
              </TileGrid>
              <Text variant="caption" testID="stickers-count">
                {items.length === 0
                  ? t('stickers.emptyTitle')
                  : `${selectedLabel} · ${sheetsLabel}`}
              </Text>
            </View>

            <View style={styles.section}>
              <SectionHeader
                title={t('stickers.previewTitle')}
                caption={t('stickers.previewCaption')}
              />
              <View style={styles.preview}>
                {items.length === 0 ? (
                  <EmptyState
                    title={t('stickers.emptyTitle')}
                    body={t('stickers.emptyBody')}
                    pose="sleeping"
                    sprig={null}
                    testID="stickers-preview-empty"
                  />
                ) : previewWidth > 0 ? (
                  <StickerPreview items={items} width={previewWidth} testID="stickers-preview" />
                ) : null}
              </View>
              <Text variant="caption">{t('stickers.cutHint')}</Text>
            </View>

            <View style={styles.actions}>
              <Button
                label={t('stickers.print')}
                onPress={onPrint}
                icon={uiIcons.print}
                size="lg"
                fullWidth
                disabled={!canPrint || items.length === 0}
                testID="stickers-print"
              />
            </View>
          </>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    gap: spacing.xl,
  },
  section: {
    gap: spacing.md,
  },
  headerActions: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  preview: {
    alignSelf: 'stretch',
  },
  actions: {
    gap: spacing.sm,
    paddingBottom: spacing.xl,
  },
});
