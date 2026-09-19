import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { type ReactElement, useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { spacing } from '../../design/tokens';
import { authClient } from '../../lib/auth-client';
import { Button } from '../../ui/atoms/button';
import { Text } from '../../ui/atoms/text';
import { uiIcons } from '../../ui/icons/registry';
import { CatMascot } from '../../ui/illustrations/cat';
import { ChoiceCard } from '../../ui/molecules/choice-card';
import { SectionHeader } from '../../ui/molecules/section-header';
import { Screen } from '../../ui/organisms/screen';
import { forgetPreviousIdentity } from '../session/identity';

/**
 * The fork in onboarding: the first person in a household starts one, everybody
 * after them arrives with eight characters from a group chat (spec §6).
 *
 * It also carries the only sign-out in T8. Somebody signed in with no household
 * is the one person who can be genuinely stuck — the wrong account on a shared
 * tablet, a sign-up they meant to make with another address — and every other
 * route in the app assumes they have somewhere to go.
 */
export function OnboardingStartContainer(): ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [signingOut, setSigningOut] = useState(false);

  const signOut = useCallback(async (): Promise<void> => {
    setSigningOut(true);
    try {
      await authClient.signOut();
    } catch {
      // The session is being abandoned either way; a server that cannot be
      // reached must not trap somebody on this screen.
    }
    // Clearing the cache before the gate reacts means the next person never
    // sees a frame of this one's home.
    forgetPreviousIdentity(queryClient);
  }, [queryClient]);

  return (
    <Screen sprig="olive" testID="screen-onboarding-start">
      <View style={styles.wrapper}>
        <View style={styles.art}>
          <CatMascot pose="peeking" size={132} />
        </View>
        <SectionHeader title={t('onboarding.startTitle')} caption={t('onboarding.startCaption')} />

        <View style={styles.choices}>
          <ChoiceCard
            title={t('onboarding.createHousehold')}
            body={t('onboarding.createHouseholdBody')}
            icon={uiIcons.home}
            tone="sage"
            onPress={() => router.push('/create-household')}
            testID="choice-create"
          />
          <ChoiceCard
            title={t('onboarding.joinHousehold')}
            body={t('onboarding.joinHouseholdBody')}
            icon={uiIcons.household}
            tone="teal"
            onPress={() => router.push('/join')}
            testID="choice-join"
          />
        </View>

        <View style={styles.footer}>
          <Text variant="caption" align="center">
            {t('auth.notYou')}
          </Text>
          <Button
            label={t('auth.signOut')}
            onPress={() => void signOut()}
            variant="ghost"
            icon={uiIcons.leave}
            loading={signingOut}
            testID="sign-out"
          />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    gap: spacing.xl,
  },
  art: {
    alignItems: 'center',
  },
  choices: {
    gap: spacing.md,
  },
  footer: {
    marginTop: 'auto',
    paddingBottom: spacing.lg,
    alignItems: 'center',
    gap: spacing.xs,
  },
});
