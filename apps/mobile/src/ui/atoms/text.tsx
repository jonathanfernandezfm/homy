import type { ReactElement } from 'react';
import { Text as RNText, type TextProps as RNTextProps } from 'react-native';
import { type ColorToken, colors } from '../../design/tokens';
import { type TextVariant, textVariants } from '../../design/typography';

export interface TextProps extends RNTextProps {
  /** Which entry of the type ramp this is. Never a size and a weight. */
  readonly variant?: TextVariant;
  /** Overrides only the colour; the rest of the variant stands. */
  readonly tone?: ColorToken;
  readonly align?: 'left' | 'center' | 'right';
}

/**
 * The only way text reaches the screen. Wrapping React Native's `Text` is what
 * makes the type ramp enforceable: a component picks a variant, and if the
 * design needs a new one it is added to `textVariants`, where it can be seen
 * next to the others.
 */
export function Text({ variant = 'body', tone, align, style, ...rest }: TextProps): ReactElement {
  return (
    <RNText
      {...rest}
      style={[
        textVariants[variant],
        tone === undefined ? null : { color: colors[tone] },
        align === undefined ? null : { textAlign: align },
        style,
      ]}
    />
  );
}
