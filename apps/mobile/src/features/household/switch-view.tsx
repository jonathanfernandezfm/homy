import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { spacing } from '../../design/tokens';
import { Button } from '../../ui/atoms/button';
import { Chip } from '../../ui/atoms/chip';
import { Skeleton } from '../../ui/atoms/skeleton';
import { uiIcons } from '../../ui/icons/registry';
import { BackLink } from '../../ui/molecules/back-link';
import { ChoiceCard } from '../../ui/molecules/choice-card';
import { InlineNotice } from '../../ui/molecules/inline-notice';
import { ListRow } from '../../ui/molecules/list-row';
import { SectionHeader } from '../../ui/molecules/section-header';
import { Screen } from '../../ui/organisms/screen';

export interface HouseholdChoiceModel {
  readonly householdId: string;
  readonly name: string;
  /** "3 people · Owner", already built. */
  readonly subtitle: string;
  readonly isCurrent: boolean;
}

export interface SwitchHouseholdViewProps {
  readonly state: 'loading' | 'error' | 'ready';
  readonly households: readonly HouseholdChoiceModel[];
  /**
   * Why a second home cannot be started or joined on this plan, already
   * worded, or `null` when it can (`can(plan, 'multipleHouseholds')`).
   */
  readonly entitlementRefusal: string | null;
  readonly onSelect: (householdId: string) => void;
  readonly onCreate: () => void;
  readonly onJoin: () => void;
  readonly onClose: () => void;
  readonly onRetry: () => void;
}

/**
 * Every roof this person is under, and the two ways to add another.
 *
 * A modal rather than a tab: switching household is a thing you do and then
 * leave, and whatever screen sent you here is where you want to be afterwards
 * — reading the same feed for a different house.
 */
export function SwitchHouseholdView({
  state,
  households,
  entitlementRefusal,
  onSelect,
  onCreate,
  onJoin,
  onClose,
  onRetry,
}: SwitchHouseholdViewProps): ReactElement {
  const { t } = useTranslation();

  return (
    <Screen sprig="fern" testID="screen-household-switch">
      <View style={styles.page}>
        {/*
         * Top left, with the close glyph: this screen is dismissed rather than
         * popped, but it is still a screen you leave, and one affordance in one
         * place beats a full-width button at the bottom of a list that scrolls.
         */}
        <BackLink
          label={t('common.close')}
          onPress={onClose}
          icon={uiIcons.close}
          testID="switch-close"
        />

        <SectionHeader
          title={t('household.switchHousehold')}
          caption={t('household.switchCaption')}
        />

        {state === 'error' ? (
          <View style={styles.section}>
            <InlineNotice tone="danger" message={t('household.loadFailed')} />
            <Button label={t('common.retry')} onPress={onRetry} variant="secondary" fullWidth />
          </View>
        ) : null}

        <View style={styles.section}>
          {state === 'loading' ? (
            <>
              <Skeleton height={64} radiusToken="sm" />
              <Skeleton height={64} radiusToken="sm" />
            </>
          ) : (
            households.map((entry) => (
              <ListRow
                key={entry.householdId}
                title={entry.name}
                subtitle={entry.subtitle}
                trailing={
                  entry.isCurrent ? (
                    <Chip label={t('household.current')} tone="sage" selected />
                  ) : undefined
                }
                accessibilityLabel={`${entry.name}, ${entry.subtitle}`}
                accessibilityHint={entry.isCurrent ? undefined : t('household.switchTo')}
                onPress={() => onSelect(entry.householdId)}
                showChevron={!entry.isCurrent}
                testID={`switch-to-${entry.householdId}`}
              />
            ))
          )}
        </View>

        <View style={styles.section}>
          {entitlementRefusal === null ? (
            <>
              <ChoiceCard
                title={t('household.createAnother')}
                body={t('household.createAnotherBody')}
                icon={uiIcons.add}
                onPress={onCreate}
                tone="sage"
                testID="switch-create"
              />
              <ChoiceCard
                title={t('household.joinAnother')}
                body={t('household.joinAnotherBody')}
                icon={uiIcons.household}
                onPress={onJoin}
                tone="teal"
                testID="switch-join"
              />
            </>
          ) : (
            <InlineNotice
              tone="info"
              message={entitlementRefusal}
              testID="switch-entitlement-refusal"
            />
          )}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    gap: spacing.xl,
  },
  section: {
    gap: spacing.md,
  },
});
