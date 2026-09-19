import { Stack } from 'expo-router';
import type { ReactElement } from 'react';
import { colors } from '../../src/design/tokens';

/** Welcome, sign in, sign up. No tab bar, no back-to-the-app escape hatch. */
export default function AuthLayout(): ReactElement {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.paper },
      }}
    />
  );
}
