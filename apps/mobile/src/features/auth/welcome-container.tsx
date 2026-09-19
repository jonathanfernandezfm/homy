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
    <Screen sprig="berry" sprigSide="left" testID="screen-welcome">
      <View style={styles.wrapper}>
        <View style={styles.art}>
          <CatMascot pose="peeking" size={168} />
        </View>
        <SectionHeader title={t('auth.welcomeTitle')} caption={t('auth.welcomeCaption')} />
        <Text variant="body" tone="inkSoft">
          {t('auth.welcomeBody')}
        </Text>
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
  art: {
    alignItems: 'center',
    paddingTop: spacing.xl,
  },
  actions: {
    gap: spacing.md,
    marginTop: 'auto',
    paddingBottom: spacing.xl,
  },
});
