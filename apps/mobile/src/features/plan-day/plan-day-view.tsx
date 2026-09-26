import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { CHORE_COLUMN_MIN_WIDTH } from '../../design/layout';
import { spacing, tileSize } from '../../design/tokens';
import { Button } from '../../ui/atoms/button';
import { Card } from '../../ui/atoms/card';
import { Divider } from '../../ui/atoms/divider';
import { Skeleton } from '../../ui/atoms/skeleton';
import { Text } from '../../ui/atoms/text';
import { BackLink } from '../../ui/molecules/back-link';
import { EmptyState } from '../../ui/molecules/empty-state';
import { InlineNotice } from '../../ui/molecules/inline-notice';
import { OptionChips } from '../../ui/molecules/option-chips';
import { SectionHeader } from '../../ui/molecules/section-header';
import { SelectableTile } from '../../ui/molecules/selectable-tile';
import { Screen } from '../../ui/organisms/screen';
import { TileGrid } from '../../ui/organisms/tile-grid';

/**
 * "Plan your day", drawn. No queries, no mutation, no router: every name
 * arrives translated, the area headings arrive as words, and every tap is a
 * callback. What this file still uses `t` for is its own furniture — the title,
 * the question above the chips, the empty and failed states.
 */

export type PlanDayState = 'loading' | 'error' | 'ready';

export interface PlanAssigneeModel {
  readonly id: string;
  /** "Ana", or "Jonathan (you)" for the reader. */
  readonly label: string;
}

export interface PlanTileModel {
  readonly id: string;
  readonly iconKey: string;
  /** Translated. */
  readonly label: string;
  readonly selected: boolean;
  /** Already due today or overdue; still tickable — ticking it hands it over. */
  readonly inToday: boolean;
  readonly tintIndex: number;
}

export interface PlanGroupModel {
  readonly key: string;
  /** The area, translated: "Kitchen". */
  readonly heading: string;
  readonly tiles: readonly PlanTileModel[];
}

export interface PlanDayViewProps {
  readonly state: PlanDayState;
  readonly assignees: readonly PlanAssigneeModel[];
  readonly assigneeId: string | null;
  readonly groups: readonly PlanGroupModel[];
  /** "Plan 3 chores", or the quiet version with nothing ticked. */
  readonly submitLabel: string;
  /** Who the plan goes to, for a screen reader: "Puts them in Today for Ana". */
  readonly submitHint: string | undefined;
  readonly canSubmit: boolean;
  readonly submitting: boolean;
  readonly selectedCount: number;
  /** A refusal from the server, already a sentence. */
  readonly failure: string | null;
  readonly onPickAssignee: (memberId: string) => void;
  readonly onToggle: (choreId: string) => void;
  readonly onSubmit: () => void;
  readonly onRetry: () => void;
  readonly onBack: () => void;
  readonly onAddChore: () => void;
}

export function PlanDayView({
  state,
  assignees,
  assigneeId,
  groups,
  submitLabel,
  submitHint,
  canSubmit,
  submitting,
  selectedCount,
  failure,
  onPickAssignee,
  onToggle,
  onSubmit,
  onRetry,
  onBack,
  onAddChore,
}: PlanDayViewProps): ReactElement {
  const { t } = useTranslation();
  const empty = state === 'ready' && groups.length === 0;

  return (
    <Screen sprig="chamomile" testID="screen-plan-day">
      <View style={styles.page}>
        <BackLink label={t('common.back')} onPress={onBack} testID="plan-day-back" />

        <SectionHeader title={t('planDay.title')} caption={t('planDay.caption')} />
        <Text variant="body" tone="inkSoft">
          {t('planDay.body')}
        </Text>

        {state === 'loading' ? <LoadingSkeletons /> : null}

        {state === 'error' ? (
          <View style={styles.group}>
            <InlineNotice tone="danger" message={t('planDay.loadFailed')} testID="plan-day-error" />
            <Button label={t('common.retry')} onPress={onRetry} variant="secondary" />
          </View>
        ) : null}

        {empty ? (
          <EmptyState
            title={t('planDay.emptyTitle')}
            body={t('planDay.emptyBody')}
            pose="peeking"
            sprig={null}
            actionLabel={t('chores.newChore')}
            onAction={onAddChore}
            testID="plan-day-empty"
          />
        ) : null}

        {state === 'ready' && !empty ? (
          <>
            <Card padding="lg">
              <OptionChips<string>
                label={t('planDay.forLabel')}
                options={assignees.map((assignee) => ({
                  value: assignee.id,
                  label: assignee.label,
                }))}
                selected={assigneeId}
                onSelect={onPickAssignee}
                tone="teal"
                disabled={submitting}
                testID="plan-day-assignee"
              />
            </Card>

            {groups.map((group) => (
              <View key={group.key} style={styles.group} testID={`plan-day-area-${group.key}`}>
                <Divider label={group.heading} />
                <TileGrid minColumnWidth={CHORE_COLUMN_MIN_WIDTH}>
                  {group.tiles.map((tile) => (
                    <SelectableTile
                      key={tile.id}
                      iconKey={tile.iconKey}
                      label={tile.label}
                      index={tile.tintIndex}
                      selected={tile.selected}
                      onToggle={() => onToggle(tile.id)}
                      disabled={submitting}
                      note={tile.inToday ? t('planDay.inToday') : undefined}
                      noteAccessibilityLabel={t('planDay.inTodayLabel')}
                      testID={`plan-day-chore-${tile.id}`}
                    />
                  ))}
                </TileGrid>
              </View>
            ))}

            {failure === null ? null : (
              <InlineNotice tone="danger" message={failure} testID="plan-day-failure" />
            )}

            <View style={styles.actions}>
              {selectedCount === 0 ? (
                <Text variant="caption" align="center">
                  {t('planDay.none')}
                </Text>
              ) : null}
              <Button
                label={submitLabel}
                onPress={onSubmit}
                disabled={!canSubmit}
                loading={submitting}
                size="lg"
                fullWidth
                accessibilityHint={submitHint}
                testID="plan-day-submit"
              />
            </View>
          </>
        ) : null}
      </View>
    </Screen>
  );
}

const TILE_PLACEHOLDERS = [0, 1, 2, 3, 4, 5, 6, 7];

function LoadingSkeletons(): ReactElement {
  return (
    <View style={styles.group}>
      <Skeleton height={96} radiusToken="lg" />
      <TileGrid minColumnWidth={CHORE_COLUMN_MIN_WIDTH} align="center">
        {TILE_PLACEHOLDERS.map((slot) => (
          <Skeleton key={slot} width={tileSize.md} height={tileSize.md} radiusToken="lg" />
        ))}
      </TileGrid>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    gap: spacing.lg,
  },
  group: {
    gap: spacing.md,
  },
  actions: {
    gap: spacing.sm,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
  },
});
