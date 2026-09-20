import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { spacing } from '../../design/tokens';
import { Button } from '../../ui/atoms/button';
import { Card } from '../../ui/atoms/card';
import { Chip } from '../../ui/atoms/chip';
import { IconTile } from '../../ui/atoms/icon-tile';
import { PointsBadge } from '../../ui/atoms/points-badge';
import { Skeleton } from '../../ui/atoms/skeleton';
import { Text } from '../../ui/atoms/text';
import { uiIcons } from '../../ui/icons/registry';
import { EmptyState } from '../../ui/molecules/empty-state';
import { InlineNotice } from '../../ui/molecules/inline-notice';
import { ListRow } from '../../ui/molecules/list-row';
import { SectionHeader } from '../../ui/molecules/section-header';
import { Screen } from '../../ui/organisms/screen';
import type { SectionState } from '../home/home-view';

/**
 * "Your chores", drawn: what the house keeps, and what it has retired.
 *
 * Two lists rather than one with a filter. A retired chore is not a chore in a
 * different state — it is history, kept so that the points and the streaks it
 * earned still add up (spec §3.1), and putting it under its own heading is what
 * makes "bring it back" read as an offer instead of an undo.
 */

export interface ChoreRowModel {
  readonly key: string;
  readonly iconKey: string;
  /** Translated. */
  readonly name: string;
  /** Its schedule, in one line. */
  readonly schedule: string;
  readonly points: number;
  readonly pointsLabel: string;
  readonly favorite: boolean;
  readonly onOpen: () => void;
}

export interface ArchivedRowModel {
  readonly key: string;
  readonly iconKey: string;
  readonly name: string;
  /** When it was retired. */
  readonly retired: string;
  readonly busy: boolean;
  readonly onOpen: () => void;
  readonly onRestore: () => void;
}

export interface ManageChoresViewProps {
  readonly active: {
    readonly state: SectionState;
    readonly rows: readonly ChoreRowModel[];
  };
  readonly archived: {
    readonly state: SectionState;
    readonly rows: readonly ArchivedRowModel[];
  };
  readonly failure: string | null;
  readonly onBack: () => void;
  readonly onNew: () => void;
  readonly onStickers: () => void;
  readonly onRetry: () => void;
}

export function ManageChoresView({
  active,
  archived,
  failure,
  onBack,
  onNew,
  onStickers,
  onRetry,
}: ManageChoresViewProps): ReactElement {
  const { t } = useTranslation();

  return (
    <Screen sprig="fern" testID="screen-manage-chores">
      <View style={styles.page}>
        <Button
          label={t('common.back')}
          onPress={onBack}
          variant="ghost"
          icon={uiIcons.back}
          testID="chores-back"
        />

        <SectionHeader title={t('chores.manageTitle')} caption={t('chores.manageCaption')} />

        <View style={styles.actions}>
          <Button
            label={t('chores.newChore')}
            onPress={onNew}
            icon={uiIcons.add}
            testID="chores-new"
          />
          <Button
            label={t('chores.stickerSheet')}
            onPress={onStickers}
            variant="secondary"
            icon={uiIcons.print}
            testID="chores-stickers"
          />
        </View>

        {failure === null ? null : (
          <InlineNotice message={failure} tone="danger" testID="chores-failure" />
        )}

        <View style={styles.section}>
          <SectionHeader title={t('chores.manageActive')} />

          {active.state === 'loading' ? <RowSkeletons /> : null}

          {active.state === 'error' ? (
            <View style={styles.section}>
              <InlineNotice
                tone="danger"
                message={t('chores.loadFailed')}
                testID="chores-active-error"
              />
              <Button label={t('common.retry')} onPress={onRetry} variant="secondary" />
            </View>
          ) : null}

          {active.state === 'ready' && active.rows.length === 0 ? (
            <EmptyState
              title={t('chores.manageEmptyTitle')}
              body={t('chores.manageEmptyBody')}
              pose="peeking"
              sprig={null}
              actionLabel={t('chores.newChore')}
              onAction={onNew}
              testID="chores-active-empty"
            />
          ) : null}

          {active.state === 'ready' && active.rows.length > 0 ? (
            <View style={styles.list} testID="chores-active">
              {active.rows.map((row, index) => (
                <ListRow
                  key={row.key}
                  title={row.name}
                  subtitle={row.schedule}
                  onPress={row.onOpen}
                  leading={
                    <IconTile
                      iconKey={row.iconKey}
                      index={index}
                      size="sm"
                      accessibilityLabel={row.name}
                    />
                  }
                  trailing={
                    <View style={styles.trailing}>
                      {row.favorite ? <Chip label={t('chores.favorite')} tone="marigold" /> : null}
                      <PointsBadge
                        points={row.points}
                        size="sm"
                        accessibilityLabel={row.pointsLabel}
                      />
                    </View>
                  }
                  accessibilityLabel={`${row.name}, ${row.schedule}, ${row.pointsLabel}`}
                  testID={`chore-row-${row.key}`}
                />
              ))}
            </View>
          ) : null}
        </View>

        <View style={styles.section}>
          <SectionHeader
            title={t('chores.manageArchived')}
            caption={t('chores.manageArchivedCaption')}
          />

          {archived.state === 'loading' ? <RowSkeletons /> : null}

          {archived.state === 'error' ? (
            <InlineNotice
              tone="danger"
              message={t('chores.loadFailed')}
              testID="chores-archived-error"
            />
          ) : null}

          {archived.state === 'ready' && archived.rows.length === 0 ? (
            <EmptyState
              title={t('chores.archivedEmptyTitle')}
              body={t('chores.archivedEmptyBody')}
              pose="sleeping"
              sprig={null}
              testID="chores-archived-empty"
            />
          ) : null}

          {archived.state === 'ready' && archived.rows.length > 0 ? (
            <View style={styles.list} testID="chores-archived">
              {archived.rows.map((row) => (
                <Card key={row.key} padding="lg" testID={`chore-archived-${row.key}`}>
                  <View style={styles.archived}>
                    <View style={styles.archivedText}>
                      <Text variant="bodyStrong">{row.name}</Text>
                      <Text variant="caption">{row.retired}</Text>
                    </View>
                    <View style={styles.archivedActions}>
                      <Button
                        label={t('chores.unarchive')}
                        onPress={row.onRestore}
                        variant="secondary"
                        loading={row.busy}
                        accessibilityHint={t('chores.unarchiveHint')}
                        testID={`chore-restore-${row.key}`}
                      />
                      <Button
                        label={t('chores.openDetail')}
                        onPress={row.onOpen}
                        variant="ghost"
                        accessibilityLabel={`${t('chores.openDetail')}: ${row.name}`}
                        testID={`chore-open-archived-${row.key}`}
                      />
                    </View>
                  </View>
                </Card>
              ))}
            </View>
          ) : null}
        </View>
      </View>
    </Screen>
  );
}

function RowSkeletons(): ReactElement {
  return (
    <View style={styles.list}>
      <Skeleton height={72} radiusToken="sm" />
      <Skeleton height={72} radiusToken="sm" />
      <Skeleton height={72} radiusToken="sm" />
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    gap: spacing.xl,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  section: {
    gap: spacing.md,
  },
  list: {
    gap: spacing.sm,
  },
  trailing: {
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
  archived: {
    gap: spacing.md,
  },
  archivedText: {
    gap: 2,
  },
  archivedActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});
