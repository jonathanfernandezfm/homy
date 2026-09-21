import { useRouter } from 'expo-router';
import { type ReactElement, useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, View } from 'react-native';
import { spacing } from '../../design/tokens';
import { writeValue } from '../../lib/storage';
import { Button } from '../../ui/atoms/button';
import { Text } from '../../ui/atoms/text';
import { uiIcons } from '../../ui/icons/registry';
import { CatMascot } from '../../ui/illustrations/cat';
import { InlineNotice } from '../../ui/molecules/inline-notice';
import { SectionHeader } from '../../ui/molecules/section-header';
import { Screen } from '../../ui/organisms/screen';
import type { NotificationIntent } from './notification-intent';

/**
 * The last step before Home: asking about nudges *before* the operating system
 * does.
 *
 * The system prompt can only ever be shown once. Asking here first means a "not
 * now" costs nothing — it can be revisited from settings — where a denied system
 * permission can only be undone in the OS settings app, which is where
 * notifications go to die.
 *
 * The answer is remembered (`notificationPrimerSeen`) and nothing else happens:
 * requesting the permission and registering the Expo push token is T12's work,
 * once `expo-notifications` is in the build. On web there is no token to
 * register at all, so the screen says so instead of promising a buzz that will
 * never come.
 */
export function NotificationPrimerContainer(): ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const [saving, setSaving] = useState<NotificationIntent | null>(null);

  const answer = useCallback(
    async (intent: NotificationIntent): Promise<void> => {
      if (saving !== null) return;
      setSaving(intent);
      // `writeValue` swallows its own failures: losing this preference means the
      // primer is shown once more, which is not worth blocking the last step of
      // onboarding over.
      await writeValue('notificationPrimerSeen', intent);
      router.replace('/');
    },
    [router, saving],
  );

  const isWeb = Platform.OS === 'web';

  return (
    <Screen sprig="olive" testID="screen-notification-primer">
      <View style={styles.wrapper}>
        <View style={styles.art}>
          {/* The calico, so the last onboarding step is not the third tabby. */}
          <CatMascot pose="sitting" cat="calico" size={140} />
        </View>
        <SectionHeader
          title={t('onboarding.notificationsTitle')}
          caption={t('onboarding.notificationsCaption')}
        />
        <Text variant="body" tone="inkSoft">
          {t('onboarding.notificationsBody')}
        </Text>

        <InlineNotice
          message={isWeb ? t('onboarding.notificationsWeb') : t('onboarding.notificationsAsk')}
          tone="info"
          icon={uiIcons.bell}
        />

        <View style={styles.actions}>
          <Button
            label={t('onboarding.enableNotifications')}
            onPress={() => void answer('accepted')}
            loading={saving === 'accepted'}
            icon={uiIcons.bell}
            size="lg"
            fullWidth
            testID="notifications-accept"
          />
          <Button
            label={t('common.skip')}
            onPress={() => void answer('declined')}
            loading={saving === 'declined'}
            variant="ghost"
            fullWidth
            testID="notifications-skip"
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
    paddingTop: spacing.md,
  },
  actions: {
    gap: spacing.sm,
    marginTop: 'auto',
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
  },
});
