import { Tabs, useRouter, useSegments } from 'expo-router';
import { type ReactElement, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useMotion } from '../../src/design/motion';
import { colors } from '../../src/design/tokens';
import { TabBar, type TabKey } from '../../src/ui/organisms/tab-bar';

/**
 * Home · Activity · [Scan] · Stats · Household (spec §6).
 *
 * The bar itself is presentational (`ui/organisms/tab-bar.tsx`); this file is
 * the container that translates its labels and turns a tab key into a route.
 * That split is why the gallery can render the bar without a navigator.
 */

/** Tab key → the route file it belongs to, and back again. */
const ROUTE_FOR_TAB: Readonly<Record<TabKey, '/' | '/activity' | '/stats' | '/household'>> = {
  home: '/',
  activity: '/activity',
  stats: '/stats',
  household: '/household',
};

const TAB_FOR_SEGMENT: Readonly<Record<string, TabKey>> = {
  index: 'home',
  activity: 'activity',
  stats: 'stats',
  household: 'household',
};

export default function TabsLayout(): ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const motion = useMotion();
  const segments = useSegments();

  // Inside `(tabs)` the second segment is the screen; `/` has none, which is
  // the index route and therefore Home. `useSegments` is typed against the
  // generated route table, so it is read here as the plain array it is.
  const path: readonly string[] = segments;
  const activeKey: TabKey = TAB_FOR_SEGMENT[path[1] ?? 'index'] ?? 'home';

  const labels = useMemo(
    () => ({
      home: t('nav.home'),
      activity: t('nav.activity'),
      stats: t('nav.stats'),
      household: t('nav.household'),
    }),
    [t],
  );

  const handleSelect = useCallback(
    (key: TabKey) => {
      router.navigate(ROUTE_FOR_TAB[key]);
    },
    [router],
  );

  const handleScan = useCallback(() => {
    router.push('/scan');
  }, [router]);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.paper },
        // The navigator animates with React Native's `Animated`, which does not
        // read the system reduce-motion flag, so it is honoured here instead.
        animation: motion.reduced ? 'none' : 'shift',
      }}
      tabBar={() => (
        <TabBar
          activeKey={activeKey}
          onSelect={handleSelect}
          onScan={handleScan}
          labels={labels}
          scanLabel={t('nav.scan')}
        />
      )}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="activity" />
      <Tabs.Screen name="stats" />
      <Tabs.Screen name="household" />
    </Tabs>
  );
}
