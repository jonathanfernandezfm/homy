import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { type ReactElement, useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { spacing } from '../../design/tokens';
import { errorMessageForReason } from '../../lib/i18n/errors';
import { readValue } from '../../lib/storage';
import { reasonOf, useTRPC } from '../../lib/trpc';
import { useHouseholdStore } from '../../state/household-store';
import { Button } from '../../ui/atoms/button';
import { Text } from '../../ui/atoms/text';
import { TextField } from '../../ui/atoms/text-field';
import { uiIcons } from '../../ui/icons/registry';
import { CatMascot } from '../../ui/illustrations/cat';
import { InlineNotice } from '../../ui/molecules/inline-notice';
import { SectionHeader } from '../../ui/molecules/section-header';
import { Screen } from '../../ui/organisms/screen';
import { destinationAfterHousehold } from './after-household';
import { createSubmitLatch } from './submit-latch';
import { INVITE_CODE_INPUT_MAX, inviteCodeProblem, normalizedInviteCode } from './validation';

/**
 * Joining with a code.
 *
 * The code is checked for shape before anything is sent: the API counts wrong
 * guesses against a per-user, per-address and global budget (spec §9), and a
 * six-character typo must not spend one of those. Whether a well-formed code
 * opens a door is the server's answer, translated through the usual
 * `reason` → `t('error.<reason>')` path.
 */
export function JoinHouseholdContainer(): ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const setActiveHousehold = useHouseholdStore((state) => state.setActiveHousehold);

  const [code, setCode] = useState('');
  const [problem, setProblem] = useState<'malformed' | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  /**
   * Held from the tap until the navigation, not just while the mutation is in
   * flight: joining is idempotent server-side, but the refetch that follows it
   * is a window in which the button would otherwise be live again
   * (`submit-latch.ts`).
   */
  const latch = useRef(createSubmitLatch()).current;
  const [submitting, setSubmitting] = useState(false);

  const join = useMutation(trpc.households.join.mutationOptions());

  const submit = useCallback(async (): Promise<void> => {
    if (!latch.begin()) return;
    const found = inviteCodeProblem(code);
    setProblem(found);
    setFailure(null);
    if (found !== null) {
      latch.release();
      return;
    }

    const normalized = normalizedInviteCode(code);
    if (normalized === null) {
      latch.release();
      return;
    }

    setSubmitting(true);
    try {
      const result = await join.mutateAsync({ code: normalized });
      setActiveHousehold(result.household.id);
      // As in `pick-chores`: the gate routes on this list, so it has to be true
      // before the next screen is shown.
      await queryClient.refetchQueries(trpc.households.list.queryFilter());
      // Onboarding goes on to the primer; an *extra* home joined from the
      // switcher goes straight Home (`after-household.ts`).
      const destination = destinationAfterHousehold(await readValue('notificationPrimerSeen'));
      // The flow is over, so the screens behind it go too: `replace` alone
      // swaps the top route, and Back from the primer would walk into a join
      // screen for a household this person is already in.
      if (router.canDismiss()) router.dismissAll();
      router.replace(destination);
    } catch (error) {
      setFailure(errorMessageForReason(t, reasonOf(error)));
      setSubmitting(false);
      latch.release();
    }
  }, [code, join, latch, queryClient, router, setActiveHousehold, t, trpc.households.list]);

  return (
    <Screen sprig="lavender" avoidKeyboard testID="screen-join-household">
      <View style={styles.wrapper}>
        <Button
          label={t('common.back')}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/start'))}
          variant="ghost"
          icon={uiIcons.back}
        />
        <View style={styles.art}>
          <CatMascot pose="peeking" size={116} />
        </View>
        <SectionHeader
          title={t('onboarding.joinHousehold')}
          caption={t('onboarding.startCaption')}
        />
        <Text variant="body" tone="inkSoft">
          {t('onboarding.joinHouseholdBody')}
        </Text>

        {failure === null ? null : <InlineNotice message={failure} tone="danger" />}

        <TextField
          label={t('onboarding.inviteCode')}
          value={code}
          onChangeText={setCode}
          placeholder={t('onboarding.inviteCodePlaceholder')}
          error={problem === null ? null : t('onboarding.inviteCodeRequired')}
          hint={t('onboarding.inviteCodeHint')}
          // The alphabet has no lower case and no ambiguous glyphs, so the
          // keyboard may as well start in capitals and skip autocorrect.
          autoCapitalize="characters"
          autoComplete="off"
          maxLength={INVITE_CODE_INPUT_MAX}
          returnKeyType="go"
          onSubmitEditing={() => void submit()}
          testID="field-invite-code"
        />

        <View style={styles.actions}>
          <Button
            label={t('onboarding.joinIt')}
            onPress={() => void submit()}
            loading={submitting}
            size="lg"
            fullWidth
            testID="submit-join"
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
  art: {
    alignItems: 'center',
  },
  actions: {
    marginTop: 'auto',
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
  },
});
