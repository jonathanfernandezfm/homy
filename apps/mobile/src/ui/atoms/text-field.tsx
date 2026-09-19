import { type ReactElement, useState } from 'react';
import {
  type KeyboardTypeOptions,
  StyleSheet,
  TextInput,
  type TextInputProps,
  View,
} from 'react-native';
import {
  borderWidth,
  colors,
  fontSize,
  MIN_TOUCH_TARGET,
  radius,
  spacing,
} from '../../design/tokens';
import { fontFamilies, textVariants } from '../../design/typography';
import { Text } from './text';

export interface TextFieldProps {
  readonly label: string;
  readonly value: string;
  readonly onChangeText: (value: string) => void;
  readonly placeholder?: string;
  /** Shown under the field and announced; turns the border terracotta. */
  readonly error?: string | null;
  /** Shown under the field when there is no error. */
  readonly hint?: string;
  readonly secureTextEntry?: boolean;
  readonly keyboardType?: KeyboardTypeOptions;
  readonly autoCapitalize?: TextInputProps['autoCapitalize'];
  readonly autoComplete?: TextInputProps['autoComplete'];
  readonly textContentType?: TextInputProps['textContentType'];
  readonly maxLength?: number;
  readonly multiline?: boolean;
  readonly editable?: boolean;
  readonly onSubmitEditing?: () => void;
  readonly returnKeyType?: TextInputProps['returnKeyType'];
  readonly testID?: string;
}

/**
 * A labelled input. The label is always visible — no placeholder-as-label,
 * which disappears exactly when somebody needs it — and it is bound to the
 * field through `accessibilityLabel` rather than a web-style `for`, which
 * React Native has no equivalent of.
 */
export function TextField({
  label,
  value,
  onChangeText,
  placeholder,
  error = null,
  hint,
  secureTextEntry = false,
  keyboardType,
  autoCapitalize = 'sentences',
  autoComplete,
  textContentType,
  maxLength,
  multiline = false,
  editable = true,
  onSubmitEditing,
  returnKeyType,
  testID,
}: TextFieldProps): ReactElement {
  const [focused, setFocused] = useState(false);
  const invalid = error !== null && error.length > 0;
  const borderColor = invalid ? colors.terracotta : focused ? colors.forest : colors.borderStrong;

  return (
    <View style={styles.wrapper}>
      <Text variant="label" tone="inkSoft">
        {label}
      </Text>
      <TextInput
        testID={testID}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        // `inkFaint` is 2.70:1 on this fill — a placeholder is text somebody
        // has to read to know what to type, so it gets the same floor as any
        // other label (spec §6).
        placeholderTextColor={colors.inkSoft}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoComplete={autoComplete}
        textContentType={textContentType}
        maxLength={maxLength}
        multiline={multiline}
        editable={editable}
        onSubmitEditing={onSubmitEditing}
        returnKeyType={returnKeyType}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        accessibilityLabel={label}
        accessibilityHint={invalid ? error : hint}
        accessibilityState={{ disabled: !editable }}
        style={[
          styles.input,
          {
            borderColor,
            borderWidth: focused || invalid ? borderWidth.thick : borderWidth.hairline,
            minHeight: multiline ? 96 : MIN_TOUCH_TARGET,
            textAlignVertical: multiline ? 'top' : 'center',
          },
        ]}
      />
      {invalid ? (
        // The border stays the painted `terracotta`; the message itself needs
        // the deep one to be readable at 12 px on paper.
        <Text variant="caption" tone="terracottaDeep" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint === undefined ? null : (
        <Text variant="caption">{hint}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.xs,
    alignSelf: 'stretch',
  },
  input: {
    ...textVariants.body,
    fontFamily: fontFamilies.body,
    fontSize: fontSize.md,
    color: colors.ink,
    backgroundColor: colors.paperRaised,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
});
