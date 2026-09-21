import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CONTENT_MAX_WIDTH } from '../../design/layout';
import {
  borderWidth,
  colors,
  MIN_TOUCH_TARGET,
  radius,
  shadows,
  spacing,
} from '../../design/tokens';
import { PressableScale } from '../atoms/pressable-scale';
import { Text } from '../atoms/text';
import { uiIcons } from '../icons/registry';

/** The four tabs, in the order they sit on the bar (spec §6). */
export const TAB_KEYS = ['home', 'activity', 'stats', 'household'] as const;
export type TabKey = (typeof TAB_KEYS)[number];

export interface TabBarProps {
  readonly activeKey: TabKey | null;
  readonly onSelect: (key: TabKey) => void;
  readonly onScan: () => void;
  /** Already translated; this component does no lookups of its own. */
  readonly labels: Readonly<Record<TabKey, string>>;
  readonly scanLabel: string;
  readonly testID?: string;
}

const ICONS: Readonly<Record<TabKey, (typeof uiIcons)[keyof typeof uiIcons]>> = {
  home: uiIcons.home,
  activity: uiIcons.activity,
  stats: uiIcons.stats,
  household: uiIcons.household,
};

/** Two tabs, the scan button, two tabs — the FAB splits the bar in half. */
const LEFT_TABS: readonly TabKey[] = ['home', 'activity'];
const RIGHT_TABS: readonly TabKey[] = ['stats', 'household'];

function TabButton({
  tabKey,
  label,
  active,
  onSelect,
}: {
  tabKey: TabKey;
  label: string;
  active: boolean;
  onSelect: (key: TabKey) => void;
}): ReactElement {
  const IconComponent = ICONS[tabKey];
  // An inactive tab is quieter than the active one, not fainter than the paper
  // it sits on: `inkFaint` reads 2.87:1 here, `inkSoft` 5.61:1. The difference
  // between the two states is carried by `forest` and by the duotone fill
  // below, both of which stay exactly as they were.
  const tint = active ? colors.forest : colors.inkSoft;
  return (
    <PressableScale
      accessibilityLabel={label}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={() => onSelect(tabKey)}
      haptic="light"
      style={styles.tab}
    >
      <IconComponent
        size={24}
        weight="duotone"
        color={tint}
        duotoneColor={colors.sage500}
        duotoneOpacity={active ? 0.5 : 0.25}
      />
      <Text variant="caption" style={{ color: tint }} numberOfLines={1}>
        {label}
      </Text>
    </PressableScale>
  );
}

/**
 * Homy's own tab bar, because the stock one cannot hold a raised scan button in
 * the middle and would paint its own greys over the paper.
 *
 * Presentational: it is told which tab is active and calls back. Which route
 * that corresponds to is the layout's business (`app/(tabs)/_layout.tsx`).
 */
export function TabBar({
  activeKey,
  onSelect,
  onScan,
  labels,
  scanLabel,
  testID,
}: TabBarProps): ReactElement {
  const insets = useSafeAreaInsets();
  const ScanIcon = uiIcons.scan;

  return (
    <View
      testID={testID}
      accessibilityRole="tablist"
      style={[styles.bar, shadows.floating, { paddingBottom: insets.bottom + spacing.sm }]}
    >
      {/*
       * The bar's paper runs edge to edge; the tabs inside it keep to the same
       * reading column the screens above do, so a desktop window does not put
       * "Home" and "Home base" three hundred pixels apart.
       */}
      <View style={styles.inner}>
        {LEFT_TABS.map((key) => (
          <TabButton
            key={key}
            tabKey={key}
            label={labels[key]}
            active={activeKey === key}
            onSelect={onSelect}
          />
        ))}

        <PressableScale
          accessibilityLabel={scanLabel}
          accessibilityRole="button"
          onPress={onScan}
          haptic="medium"
          unconstrained
          style={[styles.scan, shadows.raised]}
        >
          <ScanIcon size={28} weight="duotone" color={colors.onDark} duotoneOpacity={0.35} />
        </PressableScale>

        {RIGHT_TABS.map((key) => (
          <TabButton
            key={key}
            tabKey={key}
            label={labels[key]}
            active={activeKey === key}
            onSelect={onSelect}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.paperRaised,
    borderTopWidth: borderWidth.hairline,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    alignSelf: 'center',
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    minHeight: MIN_TOUCH_TARGET,
  },
  scan: {
    width: 60,
    height: 60,
    borderRadius: radius.full,
    backgroundColor: colors.forest,
    alignItems: 'center',
    justifyContent: 'center',
    // Lifted out of the bar, the way a FAB should be.
    marginTop: -28,
    marginHorizontal: spacing.xs,
    borderWidth: borderWidth.thick + 1,
    borderColor: colors.paper,
  },
});
