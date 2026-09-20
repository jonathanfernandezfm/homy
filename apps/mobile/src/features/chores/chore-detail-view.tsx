import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { spacing } from '../../design/tokens';
import { Button } from '../../ui/atoms/button';
import { Card } from '../../ui/atoms/card';
import { IconTile } from '../../ui/atoms/icon-tile';
import { PointsBadge } from '../../ui/atoms/points-badge';
import { SkeletonLines } from '../../ui/atoms/skeleton';
import { Text } from '../../ui/atoms/text';
import { uiIcons } from '../../ui/icons/registry';
import { EmptyState } from '../../ui/molecules/empty-state';
import { InlineNotice } from '../../ui/molecules/inline-notice';
import { SectionHeader } from '../../ui/molecules/section-header';
import { SwitchRow } from '../../ui/molecules/switch-row';
import { Screen } from '../../ui/organisms/screen';

/**
 * One chore, drawn: what it is, when it comes round, whose turn it is, and the
 * three things that can be done to it — edit it, print it, retire it.
 *
 * A retired chore renders the same screen rather than a different one. Its
 * history is the point of retiring instead of deleting, so the schedule and the
 * last-done line stay exactly where they were; only the notice at the top and
 * the button at the bottom change.
 */

export interface ChoreFactRow {
  readonly key: string;
  readonly label: string;
  readonly value: string;
}

export interface ChoreDetailModel {
  readonly iconKey: string;
  /** Translated. */
  readonly name: string;
  readonly areaLabel: string;
  readonly points: number;
  readonly pointsLabel: string;
  readonly schedule: readonly ChoreFactRow[];
  readonly history: readonly ChoreFactRow[];
  readonly favorite: boolean;
  readonly archived: boolean;
}

export interface ChoreDetailViewProps {
  readonly state: 'loading' | 'error' | 'ready';
  readonly chore: ChoreDetailModel | null;
  readonly failure: string | null;
  readonly busy: boolean;
  readonly onBack: () => void;
  readonly onEdit: () => void;
  readonly onSticker: () => void;
  readonly onToggleFavorite: (value: boolean) => void;
  readonly onArchive: () => void;
  readonly onUnarchive: () => void;
  readonly onRetry: () => void;
}

export function ChoreDetailView({
  state,
  chore,
  failure,
  busy,
  onBack,
  onEdit,
  onSticker,
  onToggleFavorite,
  onArchive,
  onUnarchive,
  onRetry,
}: ChoreDetailViewProps): ReactElement {
  const { t } = useTranslation();

  return (
    <Screen sprig="berry" testID="screen-chore-detail">
      <View style={styles.page}>
        <Button
          label={t('common.back')}
          onPress={onBack}
          variant="ghost"
          icon={uiIcons.back}
          testID="chore-back"
        />

        {state === 'loading' ? <SkeletonLines /> : null}

        {state === 'error' ? (
          <View style={styles.section}>
            <EmptyState
              title={t('chores.notFoundTitle')}
              body={t('chores.notFoundBody')}
              pose="sitting"
              sprig={null}
              testID="chore-not-found"
            />
            <Button label={t('common.retry')} onPress={onRetry} variant="secondary" />
          </View>
        ) : null}

        {state === 'ready' && chore !== null ? (
          <>
            <View style={styles.header}>
              <IconTile
                iconKey={chore.iconKey}
                size="lg"
                accessibilityLabel={chore.name}
                testID="chore-icon"
              />
              <View style={styles.headerText}>
                <Text variant="title" testID="chore-name">
                  {chore.name}
                </Text>
                <Text variant="sectionCaption">{t('chores.detailCaption')}</Text>
              </View>
            </View>

            <Card tone="sage" padding="lg">
              <View style={styles.summary}>
                <View style={styles.summaryText}>
                  <Text variant="label">{chore.areaLabel}</Text>
                  <Text variant="caption">{chore.pointsLabel}</Text>
                </View>
                <PointsBadge
                  points={chore.points}
                  size="lg"
                  accessibilityLabel={chore.pointsLabel}
                  testID="chore-points"
                />
              </View>
            </Card>

            {chore.archived ? (
              <InlineNotice
                tone="info"
                message={t('chores.archivedNotice')}
                testID="chore-archived-notice"
              />
            ) : null}

            {failure === null ? null : (
              <InlineNotice message={failure} tone="danger" testID="chore-failure" />
            )}

            <View style={styles.section}>
              <SectionHeader title={t('chores.scheduleTitle')} />
              <Card padding="lg">
                <View style={styles.facts}>
                  {chore.schedule.map((fact) => (
                    <Fact key={fact.key} fact={fact} />
                  ))}
                </View>
              </Card>
            </View>

            <View style={styles.section}>
              <SectionHeader title={t('chores.historyTitle')} />
              <Card padding="lg">
                <View style={styles.facts}>
                  {chore.history.map((fact) => (
                    <Fact key={fact.key} fact={fact} />
                  ))}
                </View>
              </Card>
            </View>

            {chore.archived ? null : (
              <SwitchRow
                title={t('chores.favorite')}
                subtitle={t('chores.favoriteHint')}
                value={chore.favorite}
                onValueChange={onToggleFavorite}
                disabled={busy}
                testID="chore-favorite"
              />
            )}

            <View style={styles.actions}>
              <Button
                label={t('chores.openSticker')}
                onPress={onSticker}
                variant="secondary"
                icon={uiIcons.scan}
                fullWidth
                testID="chore-sticker"
              />
              {chore.archived ? (
                <Button
                  label={t('chores.unarchive')}
                  onPress={onUnarchive}
                  loading={busy}
                  fullWidth
                  accessibilityHint={t('chores.unarchiveHint')}
                  testID="chore-unarchive"
                />
              ) : (
                <>
                  <Button label={t('chores.edit')} onPress={onEdit} fullWidth testID="chore-edit" />
                  <Button
                    label={t('chores.archive')}
                    onPress={onArchive}
                    variant="danger"
                    loading={busy}
                    fullWidth
                    accessibilityHint={t('chores.archiveHint')}
                    testID="chore-archive"
                  />
                </>
              )}
            </View>
          </>
        ) : null}
      </View>
    </Screen>
  );
}

function Fact({ fact }: { fact: ChoreFactRow }): ReactElement {
  return (
    <View style={styles.fact} accessible accessibilityLabel={`${fact.label}: ${fact.value}`}>
      <Text variant="caption">{fact.label}</Text>
      <Text variant="body">{fact.value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    gap: spacing.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  headerText: {
    flex: 1,
    gap: spacing.xs,
  },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  summaryText: {
    flex: 1,
    gap: 2,
  },
  section: {
    gap: spacing.md,
  },
  facts: {
    gap: spacing.lg,
  },
  fact: {
    gap: 2,
  },
  actions: {
    gap: spacing.sm,
    paddingBottom: spacing.lg,
  },
});
