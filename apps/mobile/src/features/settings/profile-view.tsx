import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { borderWidth, colors, MIN_TOUCH_TARGET, radius, spacing } from '../../design/tokens';
import type { LanguagePreference } from '../../lib/i18n/language-preference';
import { Avatar } from '../../ui/atoms/avatar';
import { Button } from '../../ui/atoms/button';
import { Card } from '../../ui/atoms/card';
import { PressableScale } from '../../ui/atoms/pressable-scale';
import { Skeleton } from '../../ui/atoms/skeleton';
import { Text } from '../../ui/atoms/text';
import { TextField } from '../../ui/atoms/text-field';
import { uiIcons } from '../../ui/icons/registry';
import { InlineNotice } from '../../ui/molecules/inline-notice';
import { OptionChips } from '../../ui/molecules/option-chips';
import { SectionHeader } from '../../ui/molecules/section-header';
import { Screen } from '../../ui/organisms/screen';

export interface ColourOption {
  /** The value stored on the user (`MEMBER_COLORS` in `@homy/domain`). */
  readonly value: string;
  /** The accessible sibling it is actually drawn in. */
  readonly display: string;
  readonly label: string;
  readonly selected: boolean;
}

export interface ProfileViewProps {
  readonly state: 'loading' | 'error' | 'ready';
  readonly name: string;
  readonly nameError: string | null;
  readonly email: string | null;
  /** The face as it will look, with whatever colour is currently picked. */
  readonly previewColor: string;
  readonly colours: readonly ColourOption[];
  readonly language: LanguagePreference;
  readonly languageOptions: readonly {
    readonly value: LanguagePreference;
    readonly label: string;
  }[];
  readonly savingName: boolean;
  readonly notice: { readonly tone: 'success' | 'danger'; readonly message: string } | null;
  readonly onNameChange: (value: string) => void;
  readonly onSaveName: () => void;
  readonly onSelectColour: (value: string) => void;
  readonly onSelectLanguage: (value: LanguagePreference) => void;
  readonly onBack: () => void;
  readonly onRetry: () => void;
}

/** Matches `NAME_MAX` on the API's `me.update` input. */
const MAX_NAME_LENGTH = 40;

const SWATCH = MIN_TOUCH_TARGET;

/**
 * You: your name, the colour you are drawn in, and which language Homy speaks.
 *
 * The colour is a row of swatches rather than a list of colour names, because
 * nobody thinks of themselves as "#367274" — but each one is still a named
 * button underneath, so the picker works without eyes (spec §6).
 *
 * The language chips are the only control in the app that changes the app while
 * you look at it: every string on this screen is re-rendered by i18next the
 * moment one is tapped, which is the honest demonstration that it worked.
 */
export function ProfileView({
  state,
  name,
  nameError,
  email,
  previewColor,
  colours,
  language,
  languageOptions,
  savingName,
  notice,
  onNameChange,
  onSaveName,
  onSelectColour,
  onSelectLanguage,
  onBack,
  onRetry,
}: ProfileViewProps): ReactElement {
  const { t } = useTranslation();

  return (
    <Screen sprig="berry" avoidKeyboard testID="screen-profile">
      <View style={styles.page}>
        <Button
          label={t('common.back')}
          onPress={onBack}
          variant="ghost"
          icon={uiIcons.back}
          testID="profile-back"
        />
        <SectionHeader title={t('settings.profileTitle')} caption={t('settings.profileCaption')} />

        {notice === null ? null : <InlineNotice tone={notice.tone} message={notice.message} />}

        {state === 'error' ? (
          <View style={styles.section}>
            <InlineNotice tone="danger" message={t('settings.profileLoadFailed')} />
            <Button label={t('common.retry')} onPress={onRetry} variant="secondary" fullWidth />
          </View>
        ) : null}

        {state === 'loading' ? (
          <View style={styles.section}>
            <Skeleton height={96} radiusToken="md" />
            <Skeleton height={64} radiusToken="sm" />
          </View>
        ) : null}

        {state === 'ready' ? (
          <>
            <Card tone="raised" padding="lg">
              <View style={styles.identity}>
                <Avatar
                  name={name.trim().length === 0 ? '?' : name}
                  color={previewColor}
                  size="lg"
                />
                <View style={styles.identityText}>
                  <Text variant="overline">{t('settings.emailLabel')}</Text>
                  <Text variant="bodyStrong" numberOfLines={1} testID="profile-email">
                    {email ?? ''}
                  </Text>
                </View>
              </View>
            </Card>

            <View style={styles.section}>
              <SectionHeader title={t('settings.profileSection')} />
              <TextField
                label={t('auth.name')}
                value={name}
                onChangeText={onNameChange}
                error={nameError}
                hint={t('settings.profileNameHint')}
                maxLength={MAX_NAME_LENGTH}
                autoCapitalize="words"
                returnKeyType="done"
                onSubmitEditing={onSaveName}
                testID="field-profile-name"
              />
              <Button
                label={t('settings.profileSave')}
                onPress={onSaveName}
                loading={savingName}
                fullWidth
                testID="profile-save-name"
              />
            </View>

            <View style={styles.section}>
              <SectionHeader
                title={t('settings.colourSection')}
                caption={t('settings.colourCaption')}
              />
              <View style={styles.swatches}>
                {colours.map((colour, index) => (
                  <PressableScale
                    key={colour.value}
                    accessibilityLabel={colour.label}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: colour.selected }}
                    onPress={() => onSelectColour(colour.value)}
                    haptic="light"
                    style={[
                      styles.swatch,
                      {
                        backgroundColor: colour.display,
                        borderColor: colour.selected ? colors.ink : colors.border,
                        borderWidth: colour.selected ? borderWidth.thick : borderWidth.hairline,
                      },
                    ]}
                    testID={`colour-${index + 1}`}
                  >
                    <View />
                  </PressableScale>
                ))}
              </View>
            </View>

            <View style={styles.section}>
              <SectionHeader
                title={t('settings.languageSection')}
                caption={t('settings.languageCaption')}
              />
              <OptionChips
                options={languageOptions.map((option) => ({
                  value: option.value,
                  label: option.label,
                }))}
                selected={language}
                onSelect={onSelectLanguage}
                tone="teal"
                testID="language-chips"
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
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  identityText: {
    flex: 1,
    gap: 2,
  },
  swatches: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  swatch: {
    width: SWATCH,
    height: SWATCH,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
