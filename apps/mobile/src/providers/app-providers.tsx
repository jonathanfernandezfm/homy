import { QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from 'expo-router';
import { type ReactElement, type ReactNode, useState } from 'react';
import { I18nextProvider } from 'react-i18next';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { navigationTheme } from '../design/theme';
import { i18n, initI18n } from '../lib/i18n';
import { createApiClient, createQueryClient, TRPCProvider } from '../lib/trpc';

/**
 * Every provider the app needs, in the one order they work in:
 *
 * 1. `GestureHandlerRootView` — has to be the outermost native view, or
 *    gestures below it never receive touches.
 * 2. `SafeAreaProvider` — insets are read by `Screen`, `Sheet` and the tab bar,
 *    so it must sit above anything that renders one.
 * 3. `ThemeProvider` — paints React Navigation's own chrome in paper tones
 *    before any screen mounts, so a push never flashes white.
 * 4. `I18nextProvider` — copy is needed by the first screen, including the
 *    session gate's fallbacks.
 * 5. `QueryClientProvider` then `TRPCProvider` — in that order, because the
 *    tRPC context builds its option helpers on top of the query client.
 *
 * Adding a provider in T8–T12 means adding it *inside* this list, not around
 * it; the file is the single answer to "where do I put this".
 */

// i18next has to be initialised before the first `useTranslation`, and module
// scope is the only thing that runs before React does.
initI18n();

export function AppProviders({ children }: { children: ReactNode }): ReactElement {
  // Created once per app launch. A `useState` initialiser rather than a module
  // constant, so Fast Refresh does not keep a client bound to a dead fetcher.
  const [queryClient] = useState(createQueryClient);
  const [apiClient] = useState(createApiClient);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider value={navigationTheme}>
          <I18nextProvider i18n={i18n}>
            <QueryClientProvider client={queryClient}>
              <TRPCProvider trpcClient={apiClient} queryClient={queryClient}>
                {children}
              </TRPCProvider>
            </QueryClientProvider>
          </I18nextProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
