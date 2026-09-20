import * as Localization from 'expo-localization';
import { type ReactElement, useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { spacing } from '../../design/tokens';
import { Button } from '../../ui/atoms/button';
import { TextField } from '../../ui/atoms/text-field';
import { InlineNotice } from '../../ui/molecules/inline-notice';
import { Sheet } from '../../ui/organisms/sheet';
import { pickTimeZone } from '../onboarding/timezone';
import {
  type HouseholdSettingsForm,
  type HouseholdSettingsPatch,
  type HouseholdSettingsProblems,
  hasSettingsProblem,
  MAX_HOUSEHOLD_NAME_LENGTH,
  MAX_TIME_ZONE_LENGTH,
  settingsPatch,
  settingsProblems,
} from './household-settings';

export interface HouseholdSettingsSheetProps {
  readonly visible: boolean;
  /** What the household is set to right now. */
  readonly current: HouseholdSettingsForm;
  readonly busy: boolean;
  /** A server refusal, already worded. Shown inside the sheet. */
  readonly refusal: string | null;
  /** Called with only the fields that moved; never with an empty patch. */
  readonly onSubmit: (patch: HouseholdSettingsPatch) => void;
  readonly onClose: () => void;
  readonly testID?: string;
}

/**
 * The owner's three settings, in a sheet rather than a screen: they are three
 * fields and they are changed rarely, and a whole route for them would put a
 * navigation between somebody and a typo they want to fix.
 *
 * The time zone is a text field with the device's own zone one tap away, not a
 * picker. A picker over the full IANA list is a scroll through six hundred
 * names, most households only ever want the one the phone is already in, and
 * the value is validated against the domain's `isTimeZone` before it is sent
 * (`household-settings.ts`). What it *means* is worth saying out loud, which is
 * what the hint under it does: this is the clock that decides when today ends
 * for everybody here.
 */
export function HouseholdSettingsSheet({
  visible,
  current,
  busy,
  refusal,
  onSubmit,
  onClose,
  testID,
}: HouseholdSettingsSheetProps): ReactElement {
  const { t } = useTranslation();
  const [form, setForm] = useState<HouseholdSettingsForm>(current);
  const [touched, setTouched] = useState(false);

  const problems: HouseholdSettingsProblems = useMemo(() => settingsProblems(form), [form]);

  const update = useCallback((field: keyof HouseholdSettingsForm, value: string) => {
    // Functional, because the next form is derived from the current one and a
    // patch built from props loses a sibling field edited in the same batch
    // (T10 convention).
    setForm((currentForm) => ({ ...currentForm, [field]: value }));
  }, []);

  const useDeviceZone = useCallback(() => {
    const zone = pickTimeZone(Localization.getCalendars().map((calendar) => calendar.timeZone));
    setForm((currentForm) => ({ ...currentForm, timezone: zone }));
  }, []);

  const submit = useCallback(() => {
    setTouched(true);
    if (hasSettingsProblem(settingsProblems(form))) return;
    const patch = settingsPatch(form, current);
    // Nothing moved: closing is the honest answer to "save" on an untouched form.
    if (patch === null) {
      onClose();
      return;
    }
    onSubmit(patch);
  }, [current, form, onClose, onSubmit]);

  /** A field's message, but only once something has been submitted. */
  const errorFor = (field: keyof HouseholdSettingsForm, message: string): string | null =>
    touched && problems[field] !== undefined ? message : null;

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t('household.editSettings')}
      caption={t('household.settingsCaption')}
      dismissLabel={t('common.dismissSheet')}
      testID={testID}
    >
      {refusal === null ? null : <InlineNotice tone="danger" message={refusal} />}

      <TextField
        label={t('household.nameLabel')}
        value={form.name}
        onChangeText={(value) => update('name', value)}
        error={errorFor('name', t('household.nameRequired'))}
        maxLength={MAX_HOUSEHOLD_NAME_LENGTH}
        autoCapitalize="words"
        testID="field-household-name"
      />

      <View style={styles.zone}>
        <TextField
          label={t('household.timezoneLabel')}
          value={form.timezone}
          onChangeText={(value) => update('timezone', value)}
          error={errorFor('timezone', t('household.timezoneInvalid'))}
          hint={t('household.timezoneHint')}
          maxLength={MAX_TIME_ZONE_LENGTH}
          autoCapitalize="none"
          autoComplete="off"
          testID="field-household-timezone"
        />
        <Button
          label={t('household.useDeviceTimezone')}
          onPress={useDeviceZone}
          variant="ghost"
          testID="household-timezone-device"
        />
      </View>

      <TextField
        label={t('household.reminderLabel')}
        value={form.reminderTime}
        onChangeText={(value) => update('reminderTime', value)}
        error={errorFor('reminderTime', t('household.reminderInvalid'))}
        hint={t('household.reminderHint')}
        keyboardType="numbers-and-punctuation"
        maxLength={5}
        autoComplete="off"
        testID="field-household-reminder"
      />

      <Button
        label={t('common.save')}
        onPress={submit}
        loading={busy}
        fullWidth
        testID="household-settings-save"
      />
      <Button
        label={t('common.cancel')}
        onPress={onClose}
        variant="secondary"
        disabled={busy}
        fullWidth
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  zone: {
    gap: spacing.xs,
  },
});
