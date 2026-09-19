import * as Localization from 'expo-localization';
import { useRouter } from 'expo-router';
import { type ReactElement, useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { spacing } from '../../design/tokens';
import { Button } from '../../ui/atoms/button';
import { Card } from '../../ui/atoms/card';
import { Text } from '../../ui/atoms/text';
import { TextField } from '../../ui/atoms/text-field';
import { uiIcons } from '../../ui/icons/registry';
import { SectionHeader } from '../../ui/molecules/section-header';
import { Screen } from '../../ui/organisms/screen';
import { useHouseholdDraftStore } from './draft-store';
import { formatTimeZone, pickTimeZone } from './timezone';
import { householdNameProblem, MAX_HOUSEHOLD_NAME_LENGTH } from './validation';

/**
 * Naming the home. One field, and the time zone the device reports shown beside
 * it rather than asked about — the zone decides when "today" ends for everybody
 * in the house (spec §3.1), so it is worth *showing*, and a zone picker as the
 * second question of a first run is worth avoiding.
 *
 * Nothing is created here: `households.create` takes the name, the zone and the
 * starter chores in one transaction, so this screen only hands a draft to the
 * next one (`draft-store.ts`).
 */
export function CreateHouseholdContainer(): ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const setDraft = useHouseholdDraftStore((state) => state.setDraft);

  const [name, setName] = useState('');
  const [problem, setProblem] = useState<'required' | null>(null);

  /**
   * `getCalendars()` is the one API that reports the *device's* zone;
   * `getLocales()` reports language. Read once: a zone that changes mid-form is
   * somebody stepping off a plane, and re-rendering the screen under them would
   * be stranger than the stale value.
   */
  const timezone = useMemo(
    () => pickTimeZone(Localization.getCalendars().map((calendar) => calendar.timeZone)),
    [],
  );

  const submit = useCallback(() => {
    const found = householdNameProblem(name);
    setProblem(found);
    if (found !== null) return;
    setDraft({ name: name.trim(), timezone });
    router.push('/pick-chores');
  }, [name, router, setDraft, timezone]);

  return (
    <Screen sprig="fern" avoidKeyboard testID="screen-create-household">
      <View style={styles.wrapper}>
        <Button
          label={t('common.back')}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/start'))}
          variant="ghost"
          icon={uiIcons.back}
        />
        <SectionHeader
          title={t('onboarding.createHousehold')}
          caption={t('onboarding.startCaption')}
        />

        <TextField
          label={t('onboarding.householdName')}
          value={name}
          onChangeText={setName}
          placeholder={t('onboarding.householdNamePlaceholder')}
          error={problem === null ? null : t('onboarding.householdNameRequired')}
          maxLength={MAX_HOUSEHOLD_NAME_LENGTH}
          autoCapitalize="words"
          returnKeyType="next"
          onSubmitEditing={submit}
          testID="field-household-name"
        />

        <Card tone="sage" padding="md">
          <View style={styles.zone}>
            <Text variant="overline">{t('onboarding.timezone')}</Text>
            <Text variant="bodyStrong" testID="detected-timezone">
              {formatTimeZone(timezone)}
            </Text>
            <Text variant="caption">{t('onboarding.timezoneDetected')}</Text>
          </View>
        </Card>

        <View style={styles.actions}>
          <Button
            label={t('common.next')}
            onPress={submit}
            size="lg"
            fullWidth
            testID="submit-household-name"
          />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    gap: spacing.lg,
  },
  zone: {
    gap: spacing.xs,
  },
  actions: {
    marginTop: 'auto',
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
  },
});
