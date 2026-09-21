import {
  CHORE_AREAS,
  type ChoreArea,
  EFFORT_LEVELS,
  type Effort,
  type IconKey,
  pointsForEffort,
  type RotationPeriod,
} from '@hofy/domain';
import type { TFunction } from 'i18next';
import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { spacing, tileSize } from '../../design/tokens';
import { Button } from '../../ui/atoms/button';
import { Card } from '../../ui/atoms/card';
import { IconTile } from '../../ui/atoms/icon-tile';
import { Skeleton } from '../../ui/atoms/skeleton';
import { Text } from '../../ui/atoms/text';
import { TextField } from '../../ui/atoms/text-field';
import { choreIconKeys } from '../../ui/icons/registry';
import { BackLink } from '../../ui/molecules/back-link';
import { InlineNotice } from '../../ui/molecules/inline-notice';
import { OptionChips } from '../../ui/molecules/option-chips';
import { SectionHeader } from '../../ui/molecules/section-header';
import { Stepper } from '../../ui/molecules/stepper';
import { SwitchRow } from '../../ui/molecules/switch-row';
import { Screen } from '../../ui/organisms/screen';
import { TileGrid } from '../../ui/organisms/tile-grid';
import {
  type AssignmentMode,
  type ChoreForm,
  type ChoreFormProblem,
  type ChoreFormProblems,
  clampEveryDays,
  effortForPoints,
  MAX_CHORE_NAME_LENGTH,
  MAX_DAY_OF_MONTH,
  MAX_EVERY_DAYS,
  MIN_EVERY_DAYS,
  type MonthDay,
  type RepeatKind,
  toggleRotationMember,
  toggleWeekday,
  WEEKDAYS,
} from './chore-form';
import { areaLabel, rotationPeriodLabel, weekdayLabel, weekdayLongLabel } from './chore-labels';

/** The icon picker's tiles carry a name only a screen reader hears. */
function iconLabel(t: TFunction, iconKey: IconKey): string {
  return t(`icon.${iconKey}` as 'icon.dishes');
}

/**
 * The chore editor, drawn — the same screen for a new chore and an existing
 * one, because they ask exactly the same questions (spec §6).
 *
 * Every control is a closed choice except the name and the reminder time, which
 * is deliberate: a chore's schedule has to survive a round trip through the
 * domain's schemas, and a chip cannot produce a weekday the domain refuses.
 * "Repeat" opens on "only once" and the branches below it appear one at a time,
 * which is the collapsed-by-default the spec asks for without a disclosure
 * widget that hides half the form behind a chevron.
 *
 * It holds no state. The form lives in the container and the rules that shape
 * it live in `chore-form.ts`, so "switching repeat kind must not lose the other
 * branch's answer" is a test rather than a component.
 */

export interface EditorMemberModel {
  readonly id: string;
  readonly name: string;
}

export interface ChoreEditorViewProps {
  readonly mode: 'create' | 'edit';
  readonly form: ChoreForm;
  readonly problems: ChoreFormProblems;
  /** Field errors stay hidden until the first submit, as the auth forms do. */
  readonly showProblems: boolean;
  readonly members: readonly EditorMemberModel[];
  readonly membersLoading: boolean;
  readonly failure: string | null;
  readonly submitting: boolean;
  readonly onPatch: (patch: Partial<ChoreForm>) => void;
  /**
   * For the fields whose new value is derived from the current one — the
   * weekday and rotation chips, which *toggle*. A patch computed from the
   * `form` prop is computed from the render that is on screen, and two taps
   * inside one frame both read the same stale list, so the second silently
   * discards the first.
   */
  readonly onUpdate: (update: (current: ChoreForm) => ChoreForm) => void;
  readonly onSubmit: () => void;
  readonly onCancel: () => void;
}

/** A field problem as a sentence; `null` keeps the field quiet. */
function problemMessage(
  t: TFunction,
  problem: ChoreFormProblem | null,
  show: boolean,
): string | null {
  if (!show || problem === null) return null;
  return t(`chores.validation.${problem}`, { count: MAX_CHORE_NAME_LENGTH });
}

const REPEAT_KINDS: readonly RepeatKind[] = ['never', 'interval', 'weekly', 'monthly'];

/**
 * The chip for `interval` reads "How often" rather than "Every 3 days": the
 * number belongs to the stepper that appears underneath, and a chip that
 * changes its own label as the stepper moves makes the row jump about.
 */
function repeatChipLabel(t: TFunction, kind: RepeatKind): string {
  switch (kind) {
    case 'never':
      return t('chores.repeatNever');
    case 'interval':
      return t('chores.everyDays');
    case 'weekly':
      return t('chores.repeatWeekly');
    case 'monthly':
      return t('chores.repeatMonthly');
  }
}

function assignmentChipLabel(t: TFunction, mode: AssignmentMode): string {
  switch (mode) {
    case 'anyone':
      return t('chores.assignmentAnyone');
    case 'fixed':
      return t('chores.assignmentFixed');
    case 'rotate':
      return t('chores.assignmentRotate');
  }
}

const ASSIGNMENT_MODES: readonly AssignmentMode[] = ['anyone', 'fixed', 'rotate'];
const ROTATION_PERIODS: readonly RotationPeriod[] = ['occurrence', 'week', 'month'];
const MONTH_DAYS: readonly MonthDay[] = [
  ...Array.from({ length: MAX_DAY_OF_MONTH }, (_, index) => index + 1),
  'last',
];

export function ChoreEditorView({
  mode,
  form,
  problems,
  showProblems,
  members,
  membersLoading,
  failure,
  submitting,
  onPatch,
  onUpdate,
  onSubmit,
  onCancel,
}: ChoreEditorViewProps): ReactElement {
  const { t } = useTranslation();
  const effort = effortForPoints(form.points);

  return (
    <Screen sprig="fern" avoidKeyboard testID="screen-chore-editor">
      <View style={styles.page}>
        <BackLink label={t('common.back')} onPress={onCancel} testID="editor-back" />

        <SectionHeader
          title={mode === 'create' ? t('chores.newTitle') : t('chores.editTitle')}
          caption={t('chores.detailCaption')}
        />

        {failure === null ? null : (
          <InlineNotice message={failure} tone="danger" testID="editor-failure" />
        )}

        <TextField
          label={t('chores.name')}
          value={form.name}
          onChangeText={(name) => onPatch({ name })}
          placeholder={t('chores.namePlaceholder')}
          hint={t('chores.nameHint')}
          error={problemMessage(t, problems.name, showProblems)}
          maxLength={MAX_CHORE_NAME_LENGTH}
          autoCapitalize="sentences"
          testID="editor-name"
        />

        <View style={styles.section}>
          <Text variant="label">{t('chores.icon')}</Text>
          <Text variant="caption">{t('chores.iconCaption')}</Text>
          {/*
            `IconTile` rather than `SelectableTile`: the picker is thirty-six
            drawings, and a caption under each one turns a glanceable grid into
            three screens of reading. The name is still there for a screen
            reader, which is the only thing that needs it.
          */}
          {/*
            The squircle keeps its size; the *cell* around it takes the extra
            room, so a row of icons spans the form instead of leaving a column's
            worth of paper on the right.
          */}
          <TileGrid
            minColumnWidth={tileSize.sm}
            gap={spacing.sm}
            align="center"
            testID="editor-icons"
          >
            {choreIconKeys.map((iconKey: IconKey, index) => (
              <IconTile
                key={iconKey}
                iconKey={iconKey}
                index={index}
                size="sm"
                selected={form.iconKey === iconKey}
                onPress={() => onPatch({ iconKey })}
                accessibilityLabel={iconLabel(t, iconKey)}
                testID={`editor-icon-${iconKey}`}
              />
            ))}
          </TileGrid>
        </View>

        <OptionChips<ChoreArea>
          label={t('chores.area')}
          options={CHORE_AREAS.map((area) => ({ value: area, label: areaLabel(t, area) }))}
          selected={form.area}
          onSelect={(area) => onPatch({ area })}
          tone="teal"
          testID="editor-area"
        />

        <OptionChips<Effort>
          label={t('chores.effort')}
          caption={t('chores.effortCaption')}
          options={EFFORT_LEVELS.map((level) => ({
            value: level,
            label: t(`chores.effort${level}` as 'chores.effort1'),
            accessibilityLabel: `${t(`chores.effort${level}` as 'chores.effort1')}, ${t('common.points', { count: pointsForEffort(level) })}`,
          }))}
          selected={effort}
          onSelect={(level) => onPatch({ points: pointsForEffort(level) })}
          tone="marigold"
          testID="editor-effort"
        />

        <Card padding="lg">
          <View style={styles.section}>
            <OptionChips<RepeatKind>
              label={t('chores.repeat')}
              caption={t('chores.repeatCaption')}
              options={REPEAT_KINDS.map((kind) => ({
                value: kind,
                label: repeatChipLabel(t, kind),
              }))}
              selected={form.repeat}
              onSelect={(repeat) => onPatch({ repeat })}
              testID="editor-repeat"
            />

            {form.repeat === 'interval' ? (
              <Stepper
                value={form.everyDays}
                valueLabel={
                  form.everyDays === 1
                    ? t('chores.everyDaysOne')
                    : t('chores.everyDaysValue', { count: form.everyDays })
                }
                onStep={(delta) =>
                  onUpdate((current) => ({
                    ...current,
                    everyDays: clampEveryDays(current.everyDays + delta),
                  }))
                }
                min={MIN_EVERY_DAYS}
                max={MAX_EVERY_DAYS}
                decrementLabel={t('chores.fewerDays')}
                incrementLabel={t('chores.moreDays')}
                testID="editor-every-days"
              />
            ) : null}

            {form.repeat === 'weekly' ? (
              <OptionChips<number>
                label={t('chores.weekdays')}
                options={WEEKDAYS.map((weekday) => ({
                  value: weekday,
                  label: weekdayLabel(t, weekday),
                  accessibilityLabel: weekdayLongLabel(t, weekday),
                }))}
                selected={form.weekdays}
                onSelect={(weekday) =>
                  onUpdate((current) => ({
                    ...current,
                    weekdays: toggleWeekday(current.weekdays, weekday),
                  }))
                }
                testID="editor-weekdays"
              />
            ) : null}

            {form.repeat === 'monthly' ? (
              <OptionChips<MonthDay>
                label={t('chores.dayOfMonth')}
                options={MONTH_DAYS.map((day) => ({
                  value: day,
                  label: day === 'last' ? t('chores.dayOfMonthLast') : String(day),
                  accessibilityLabel:
                    day === 'last'
                      ? t('chores.repeatMonthlyLast')
                      : t('chores.dayOfMonthValue', { day }),
                }))}
                selected={form.dayOfMonth}
                onSelect={(dayOfMonth) => onPatch({ dayOfMonth })}
                testID="editor-day-of-month"
              />
            ) : null}

            {showProblems && problems.repeat !== null ? (
              <InlineNotice
                tone="warning"
                message={t(`chores.validation.${problems.repeat}`)}
                testID="editor-repeat-problem"
              />
            ) : null}
          </View>
        </Card>

        <Card padding="lg">
          <View style={styles.section}>
            <OptionChips<AssignmentMode>
              label={t('chores.assignment')}
              caption={t('chores.assignmentCaption')}
              options={ASSIGNMENT_MODES.map((assignmentMode) => ({
                value: assignmentMode,
                label: assignmentChipLabel(t, assignmentMode),
              }))}
              selected={form.assignmentMode}
              onSelect={(assignmentMode) => onPatch({ assignmentMode })}
              tone="teal"
              testID="editor-assignment"
            />

            {membersLoading && form.assignmentMode !== 'anyone' ? (
              <Skeleton height={48} radiusToken="sm" />
            ) : null}

            {!membersLoading && form.assignmentMode === 'fixed' ? (
              <OptionChips<string>
                label={t('chores.pickPerson')}
                options={members.map((member) => ({ value: member.id, label: member.name }))}
                selected={form.fixedMemberId}
                onSelect={(fixedMemberId) => onPatch({ fixedMemberId })}
                tone="teal"
                testID="editor-person"
              />
            ) : null}

            {!membersLoading && form.assignmentMode === 'rotate' ? (
              <>
                <OptionChips<string>
                  label={t('chores.pickRotation')}
                  caption={t('chores.pickRotationHint')}
                  options={members.map((member) => ({ value: member.id, label: member.name }))}
                  selected={form.rotationMemberIds}
                  onSelect={(memberId) =>
                    onUpdate((current) => ({
                      ...current,
                      rotationMemberIds: toggleRotationMember(
                        current.rotationMemberIds,
                        memberId,
                        members.map((member) => member.id),
                      ),
                    }))
                  }
                  tone="teal"
                  testID="editor-rotation"
                />
                <OptionChips<RotationPeriod>
                  label={t('chores.rotationPeriod')}
                  options={ROTATION_PERIODS.map((period) => ({
                    value: period,
                    label: rotationPeriodLabel(t, period),
                  }))}
                  selected={form.rotationPeriod}
                  onSelect={(rotationPeriod) => onPatch({ rotationPeriod })}
                  tone="teal"
                  testID="editor-rotation-period"
                />
              </>
            ) : null}

            {showProblems && problems.assignment !== null ? (
              <InlineNotice
                tone="warning"
                message={t(`chores.validation.${problems.assignment}`)}
                testID="editor-assignment-problem"
              />
            ) : null}
          </View>
        </Card>

        <View style={styles.section}>
          <SwitchRow
            title={t('chores.reminderOn')}
            subtitle={t('chores.reminderBody')}
            value={form.reminderTime !== null}
            // Turning it on offers a time rather than an empty field; turning
            // it off forgets the time, which is what "no reminder" means to the
            // API (spec §3.1, `reminderTime: null`).
            onValueChange={(on) => onPatch({ reminderTime: on ? '09:00' : null })}
            testID="editor-reminder-switch"
          />
          {form.reminderTime === null ? null : (
            <TextField
              label={t('chores.reminderLabel')}
              value={form.reminderTime}
              onChangeText={(reminderTime) => onPatch({ reminderTime })}
              placeholder={t('chores.reminderPlaceholder')}
              hint={t('chores.reminderHint')}
              error={problemMessage(t, problems.reminder, showProblems)}
              keyboardType="numbers-and-punctuation"
              maxLength={5}
              autoCapitalize="none"
              testID="editor-reminder-time"
            />
          )}
        </View>

        <View style={styles.actions}>
          <Button
            label={mode === 'create' ? t('chores.saveNew') : t('chores.saveEdit')}
            onPress={onSubmit}
            loading={submitting}
            size="lg"
            fullWidth
            testID="editor-submit"
          />
          <Button
            label={t('common.cancel')}
            onPress={onCancel}
            variant="ghost"
            fullWidth
            testID="editor-cancel"
          />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    gap: spacing.lg,
  },
  section: {
    gap: spacing.sm,
  },
  actions: {
    gap: spacing.sm,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
  },
});
