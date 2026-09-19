import { Stack } from 'expo-router';
import type { ReactElement } from 'react';
import { colors } from '../../src/design/tokens';

/**
 * Create-or-join, then the starter chores, then the notification primer. One
 * stack so the back gesture walks the flow backwards (spec §6: "under one
 * minute" — a wrong turn must cost one swipe, not a restart).
 */
export default function OnboardingLayout(): ReactElement {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.paper },
      }}
    />
  );
}
