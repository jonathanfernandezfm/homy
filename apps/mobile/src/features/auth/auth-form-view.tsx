import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { spacing } from '../../design/tokens';
import { Button } from '../../ui/atoms/button';
import { PressableScale } from '../../ui/atoms/pressable-scale';
import { Text } from '../../ui/atoms/text';
import { TextField } from '../../ui/atoms/text-field';
import { CatMascot, type MascotCat, type MascotPose } from '../../ui/illustrations/cat';
import type { SprigKind } from '../../ui/illustrations/sprigs';
import { BackLink } from '../../ui/molecules/back-link';
import { InlineNotice } from '../../ui/molecules/inline-notice';
import { SectionHeader } from '../../ui/molecules/section-header';
import { Screen } from '../../ui/organisms/screen';

/** One text field, already translated. */
export interface AuthField {
  readonly label: string;
  readonly value: string;
  readonly onChangeText: (value: string) => void;
  /** Translated message, or `null` when the field is fine. */
  readonly error: string | null;
  readonly placeholder?: string;
  readonly hint?: string;
}

export interface AuthFormViewProps {
  readonly title: string;
  readonly caption: string;
  readonly pose?: MascotPose;
  /** Which cat greets this door, so the two forms are not the same picture. */
  readonly cat?: MascotCat;
  readonly sprig?: SprigKind;
  /** Omitted on sign-in, where there is no name to give. */
  readonly name?: AuthField;
  readonly email: AuthField;
  readonly password: AuthField;
  readonly submitLabel: string;
  readonly onSubmit: () => void;
  readonly submitting: boolean;
  /** The whole-form failure, translated; `null` when nothing has failed. */
  readonly failure: string | null;
  readonly backLabel: string;
  readonly onBack: () => void;
  readonly footerQuestion: string;
  readonly footerAction: string;
  readonly onFooterPress: () => void;
  readonly testID?: string;
}

/**
 * Both credential forms, as one presentational screen: the only structural
 * difference between signing in and signing up is whether there is a name
 * field, and duplicating a form to express that would guarantee the two drift
 * apart.
 *
 * It fetches nothing and decides nothing — every string arrives translated and
 * every failure arrives already turned into a sentence (`sign-in-container`,
 * `sign-up-container`).
 */
export function AuthFormView({
  title,
  caption,
  pose = 'peeking',
  cat = 'tabby',
  sprig = 'fern',
  name,
  email,
  password,
  submitLabel,
  onSubmit,
  submitting,
  failure,
  backLabel,
  onBack,
  footerQuestion,
  footerAction,
  onFooterPress,
  testID,
}: AuthFormViewProps): ReactElement {
  return (
    <Screen sprig={sprig} avoidKeyboard testID={testID}>
      <View style={styles.wrapper}>
        <View style={styles.top}>
          <BackLink label={backLabel} onPress={onBack} />
          <View style={styles.art}>
            <CatMascot pose={pose} cat={cat} size={104} />
          </View>
        </View>

        <SectionHeader title={title} caption={caption} />

        {failure === null ? null : <InlineNotice message={failure} tone="danger" />}

        <View style={styles.fields}>
          {name === undefined ? null : (
            <TextField
              label={name.label}
              value={name.value}
              onChangeText={name.onChangeText}
              placeholder={name.placeholder}
              error={name.error}
              hint={name.hint}
              autoCapitalize="words"
              autoComplete="name"
              textContentType="name"
              returnKeyType="next"
              testID="field-name"
            />
          )}
          <TextField
            label={email.label}
            value={email.value}
            onChangeText={email.onChangeText}
            placeholder={email.placeholder}
            error={email.error}
            hint={email.hint}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="next"
            testID="field-email"
          />
          <TextField
            label={password.label}
            value={password.value}
            onChangeText={password.onChangeText}
            placeholder={password.placeholder}
            error={password.error}
            hint={password.hint}
            secureTextEntry
            autoCapitalize="none"
            // `password` rather than `new-password` on both forms: a manager
            // offering to save a new one on sign-in is harmless, while the
            // wrong hint on sign-up stops it offering to generate one at all.
            autoComplete={name === undefined ? 'password' : 'new-password'}
            textContentType={name === undefined ? 'password' : 'newPassword'}
            returnKeyType="go"
            onSubmitEditing={onSubmit}
            testID="field-password"
          />
        </View>

        <View style={styles.actions}>
          <Button
            label={submitLabel}
            onPress={onSubmit}
            loading={submitting}
            size="lg"
            fullWidth
            testID="submit"
          />
          <PressableScale
            accessibilityLabel={`${footerQuestion} ${footerAction}`}
            accessibilityRole="link"
            onPress={onFooterPress}
            haptic="light"
            style={styles.footer}
            testID="footer-link"
          >
            <Text variant="caption">{footerQuestion}</Text>
            <Text variant="label" tone="forest">
              {footerAction}
            </Text>
          </PressableScale>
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
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  art: {
    paddingRight: spacing.sm,
  },
  fields: {
    gap: spacing.lg,
  },
  actions: {
    gap: spacing.md,
    marginTop: 'auto',
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
});
