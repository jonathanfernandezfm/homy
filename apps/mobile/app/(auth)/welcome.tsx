import { useRouter } from 'expo-router';
import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { spacing } from '../../src/design/tokens';
import { Button } from '../../src/ui/atoms/button';
import { Text } from '../../src/ui/atoms/text';
import { CatMascot } from '../../src/ui/illustrations/cat';
import { SectionHeader } from '../../src/ui/molecules/section-header';
import { Screen } from '../../src/ui/organisms/screen';

/**
 * The first screen anybody sees. Kept real rather than a placeholder because
 * it is the one screen T8 will not rewrite: it introduces the mascot, the
 * dictionary header and the paper, and everything after it is a form.
 */
export default function WelcomeRoute(): ReactElement {
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <Screen sprig="berry" sprigSide="left">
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
          <Button label={t('auth.signUp')} onPress={() => router.push('/sign-up')} fullWidth />
          <Button
            label={t('auth.signIn')}
            onPress={() => router.push('/sign-in')}
            variant="secondary"
            fullWidth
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
