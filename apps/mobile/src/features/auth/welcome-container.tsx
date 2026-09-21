import { useRouter } from 'expo-router';
import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { spacing } from '../../design/tokens';
import { Button } from '../../ui/atoms/button';
import { Text } from '../../ui/atoms/text';
import { CatMascot } from '../../ui/illustrations/cat';
import { SectionHeader } from '../../ui/molecules/section-header';
import { Screen } from '../../ui/organisms/screen';

/**
 * The first screen anybody sees: the mascot, the dictionary header, and the two
 * doors. Nothing is fetched here on purpose — it is the one screen that has to
 * come up with the API still starting.
 */
export function WelcomeContainer(): ReactElement {
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <Screen sprig="chamomile" sprigSide="left" testID="screen-welcome">
      <View style={styles.wrapper}>
        {/*
         * The mascot and the copy are centred in whatever height is left after
         * the two doors, rather than stacked at the top: on a tall phone that
         * was a paragraph of welcome followed by half a screen of blank paper.
         */}
        <View style={styles.intro}>
          <View style={styles.art}>
            {/*
             * Both cats, sat together: this is the one screen whose job is to
             * introduce Hofy, and the pair is the brand. Nothing here hangs over
             * an edge, so the peeking pose had nothing to lean on anyway.
             */}
            <CatMascot pose="sitting" cat="both" size={168} />
          </View>
          <SectionHeader title={t('auth.welcomeTitle')} caption={t('auth.welcomeCaption')} />
          <Text variant="body" tone="inkSoft">
            {t('auth.welcomeBody')}
          </Text>
        </View>
        <View style={styles.actions}>
          {/*
           * `router.push` rather than `<Link asChild>`: `Link` clones its child
           * with web anchor props, and `Button` accepts only the props it
           * documents. Keeping the button honest is worth one more line.
           */}
          <Button
            label={t('auth.signUp')}
            onPress={() => router.push('/sign-up')}
            size="lg"
            fullWidth
            testID="go-sign-up"
          />
          <Button
            label={t('auth.signIn')}
            onPress={() => router.push('/sign-in')}
            variant="secondary"
            size="lg"
            fullWidth
            testID="go-sign-in"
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
  intro: {
    flex: 1,
    justifyContent: 'center',
    gap: spacing.xl,
  },
  art: {
    alignItems: 'center',
  },
  actions: {
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
});
