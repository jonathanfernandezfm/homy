import type { ReactElement, ReactNode } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import {
  borderWidth,
  colors,
  radius,
  type ShadowName,
  shadows,
  spacing,
} from '../../design/tokens';

export interface CardProps {
  readonly children: ReactNode;
  /** `flat` drops the shadow for cards stacked inside another card. */
  readonly elevation?: ShadowName;
  readonly padding?: keyof typeof spacing | 'none';
  readonly tone?: 'raised' | 'paper' | 'sage' | 'teal';
  readonly style?: StyleProp<ViewStyle>;
  readonly testID?: string;
}

const TONES: Readonly<Record<NonNullable<CardProps['tone']>, string>> = {
  raised: colors.paperRaised,
  paper: colors.paper,
  sage: colors.sage100,
  teal: colors.teal100,
};

/**
 * A sheet of slightly lighter paper with a warm 1 px border (spec §6). Every
 * grouped block on a screen is one of these; nothing else draws its own
 * background.
 */
export function Card({
  children,
  elevation = 'soft',
  padding = 'lg',
  tone = 'raised',
  style,
  testID,
}: CardProps): ReactElement {
  return (
    <View
      testID={testID}
      style={[
        styles.base,
        shadows[elevation],
        {
          backgroundColor: TONES[tone],
          padding: padding === 'none' ? 0 : spacing[padding],
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.md,
    borderWidth: borderWidth.hairline,
    borderColor: colors.border,
    overflow: 'hidden',
  },
});
