import { CHORE_CATALOG } from '@hofy/domain';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Redirect, useRouter } from 'expo-router';
import { type ReactElement, useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { CHORE_COLUMN_MIN_WIDTH } from '../../design/layout';
import { spacing } from '../../design/tokens';
import { translateCatalogKey } from '../../lib/i18n/chore-name';
import { errorMessageForReason } from '../../lib/i18n/errors';
import { readValue } from '../../lib/storage';
import { reasonOf, useTRPC } from '../../lib/trpc';
import { useHouseholdStore } from '../../state/household-store';
import { Button } from '../../ui/atoms/button';
import { Divider } from '../../ui/atoms/divider';
import { Text } from '../../ui/atoms/text';
import { BackLink } from '../../ui/molecules/back-link';
import { InlineNotice } from '../../ui/molecules/inline-notice';
import { SectionHeader } from '../../ui/molecules/section-header';
import { SelectableTile } from '../../ui/molecules/selectable-tile';
import { Screen } from '../../ui/organisms/screen';
import { TileGrid } from '../../ui/organisms/tile-grid';
import { destinationAfterHousehold } from './after-household';
import { useHouseholdDraftStore } from './draft-store';
import { defaultSelection, groupCatalogByArea, toggleSelection } from './starter-chores';
import { createSubmitLatch } from './submit-latch';

/**
 * The starter chores, and the screen that actually creates the household.
 *
 * Everything is ticked or unticked in one place because `households.create`
 * writes the household, its owner and its chores in a single transaction: the
 * person tapping "create our home" either gets all of it or none of it, and
 * never a nameless home with no chores in it.
 */
export function PickChoresContainer(): ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const draft = useHouseholdDraftStore((state) => state.draft);
  const clearDraft = useHouseholdDraftStore((state) => state.clearDraft);
  const setActiveHousehold = useHouseholdStore((state) => state.setActiveHousehold);

  const [selected, setSelected] = useState<readonly string[]>(defaultSelection);
  const [failure, setFailure] = useState<string | null>(null);
  /**
   * Held from the tap until the navigation. `create.isPending` is not enough:
   * it goes false as soon as the server answers, while this screen is still
   * awaiting the household refetch — and a second tap in that window creates a
   * second household (`submit-latch.ts`).
   */
  const latch = useRef(createSubmitLatch()).current;
  const [submitting, setSubmitting] = useState(false);

  const groups = useMemo(() => groupCatalogByArea(), []);
  /** Position in the flattened catalog, so tile tints alternate across sections. */
  const tintIndexOf = useCallback(
    (key: string) => CHORE_CATALOG.findIndex((chore) => chore.key === key),
    [],
  );

  const create = useMutation(trpc.households.create.mutationOptions());

  const submit = useCallback(async (): Promise<void> => {
    if (draft === null) return;
    if (!latch.begin()) return;
    setFailure(null);
    setSubmitting(true);
    try {
      const result = await create.mutateAsync({
        name: draft.name,
        timezone: draft.timezone,
        catalogKeys: [...selected],
      });
      setActiveHousehold(result.household.id);
      // The session gate routes on `households.list`. Awaiting the refetch is
      // what keeps the next screen from being bounced back to `/start` by a
      // list that still says this person has no home.
      await queryClient.refetchQueries(trpc.households.list.queryFilter());
      /**
       * Read *before* the draft is cleared, and therefore before this screen
       * can re-render without one.
       *
       * Onboarding goes on to the primer; a second home started from the
       * switcher goes straight Home, because the primer was answered long ago
       * (`after-household.ts`). But the moment `clearDraft()` runs, the guard
       * at the bottom of this file redirects to `/create-household` — so any
       * `await` between the two hands that redirect the navigation, and the
       * screen lands back on "name your home" for a home that now exists.
       * Clearing and navigating stay in one tick.
       */
      const destination = destinationAfterHousehold(await readValue('notificationPrimerSeen'));
      clearDraft();
      // The flow is over, so the screens behind it go too: `replace` alone
      // swaps the top route, and Back from the primer would walk into a "name
      // your home" screen for a home that already exists.
      if (router.canDismiss()) router.dismissAll();
      router.replace(destination);
    } catch (error) {
      setFailure(errorMessageForReason(t, reasonOf(error)));
      setSubmitting(false);
      latch.release();
    }
  }, [
    clearDraft,
    create,
    draft,
    latch,
    queryClient,
    router,
    selected,
    setActiveHousehold,
    t,
    trpc.households.list,
  ]);

  // Reached directly — a reload of the web preview, a deep link — with no name
  // to create anything under.
  if (draft === null) return <Redirect href="/create-household" />;

  return (
    <Screen sprig="chamomile" testID="screen-pick-chores">
      <View style={styles.wrapper}>
        <BackLink
          label={t('common.back')}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/create-household'))}
        />
        <SectionHeader
          title={t('onboarding.pickChoresTitle')}
          caption={t('onboarding.pickChoresCaption')}
        />
        <Text variant="body" tone="inkSoft">
          {t('onboarding.pickChoresBody')}
        </Text>

        {failure === null ? null : <InlineNotice message={failure} tone="danger" />}

        {groups.map((group) => (
          <View key={group.area} style={styles.group}>
            <Divider label={t(`area.${group.area}`)} />
            <TileGrid minColumnWidth={CHORE_COLUMN_MIN_WIDTH}>
              {group.chores.map((chore) => (
                <SelectableTile
                  key={chore.key}
                  iconKey={chore.iconKey}
                  label={translateCatalogKey(t, chore.key)}
                  index={tintIndexOf(chore.key)}
                  selected={selected.includes(chore.key)}
                  onToggle={() => setSelected((current) => toggleSelection(current, chore.key))}
                  testID={`chore-${chore.key}`}
                />
              ))}
            </TileGrid>
          </View>
        ))}

        <View style={styles.actions}>
          <Text variant="caption" align="center">
            {selected.length === 0
              ? t('onboarding.pickChoresNone')
              : t('onboarding.pickChoresCount', { count: selected.length })}
          </Text>
          <Button
            label={t('onboarding.createIt')}
            onPress={() => void submit()}
            loading={submitting}
            size="lg"
            fullWidth
            testID="submit-create-household"
          />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    gap: spacing.lg,
  },
  group: {
    gap: spacing.md,
  },
  actions: {
    gap: spacing.sm,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
  },
});
