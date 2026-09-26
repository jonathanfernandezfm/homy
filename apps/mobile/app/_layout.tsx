import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { type ReactElement, useEffect } from 'react';
import { colors } from '../src/design/tokens';
import { HomeScreenSync } from '../src/features/homescreen/home-screen-sync';
import { PendingScanCapture } from '../src/features/logging/pending-scan-capture';
import { PushRegistration } from '../src/features/notifications/push-registration';
import { LiveUpdates } from '../src/features/realtime/live-updates';
import { SessionGate } from '../src/features/session/session-gate';
import { registerServiceWorker } from '../src/lib/service-worker';
import { AppProviders } from '../src/providers/app-providers';
import { useAppFonts } from '../src/providers/fonts';

/**
 * The root of the app: providers, the session gate, and one stack.
 *
 * Route files stay thin (spec §6). This one holds the only two pieces of logic
 * a layout is allowed: waiting for the fonts, and deciding which group somebody
 * belongs in — plus one line of plumbing, registering the web build's service
 * worker.
 */
export default function RootLayout(): ReactElement | null {
  const { ready } = useAppFonts();
  // Once per page load, and before the fonts: the worker has nothing to do
  // with what is on screen, so there is no reason to hold it back. A no-op on
  // a device and in development (`lib/service-worker.web.ts`).
  useEffect(() => {
    registerServiceWorker();
  }, []);
  // The splash screen is still showing, so returning nothing is the right
  // thing to draw rather than a blank paper rectangle.
  if (!ready) return null;

  return (
    <AppProviders>
      {/* Edge-to-edge is always on from SDK 57, so the bar takes no colour of
          its own — the paper behind it shows through. */}
      <StatusBar style="dark" />
      <SessionGate>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.paper },
            animation: 'slide_from_right',
          }}
        >
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="(onboarding)" />
          <Stack.Screen name="(tabs)" />
          {/* Everything that arrives as a moment rather than a place. */}
          <Stack.Screen name="scan" options={{ animation: 'fade_from_bottom' }} />
          <Stack.Screen name="log-success" options={{ presentation: 'transparentModal' }} />
          <Stack.Screen name="q/[token]" options={{ presentation: 'transparentModal' }} />
          <Stack.Screen name="log/[choreId]" options={{ presentation: 'transparentModal' }} />
          <Stack.Screen name="household/switch" options={{ presentation: 'modal' }} />
          <Stack.Screen name="_design" />
        </Stack>
      </SessionGate>
      {/*
       * After the gate, deliberately. It remembers a sticker opened by somebody
       * who is not signed in, and the gate's own sign-out handling clears exactly
       * that store — React runs sibling effects in tree order, so being second is
       * what keeps the token (`features/logging/pending-scan-capture.tsx`).
       */}
      <PendingScanCapture />
      {/*
       * Registering this device for nudges, and answering a tap on one. Outside
       * the gate for the same reason: a notification that opened the app from
       * cold arrives before any route exists
       * (`features/notifications/push-registration.tsx`).
       */}
      <PushRegistration />
      {/*
       * The Android home-screen widget and the app-icon shortcuts. Outside the
       * gate for the same reason as the two above: a shortcut chosen from a cold
       * start arrives before any route exists, and what the widget is allowed to
       * draw has to be kept current whether or not anybody is on Home
       * (`features/homescreen/home-screen-sync.tsx`).
       */}
      <HomeScreenSync />
      {/*
       * Refetching what somebody else in the house just changed, for as long as
       * the app is open (`features/realtime/live-updates.tsx`).
       */}
      <LiveUpdates />
    </AppProviders>
  );
}
