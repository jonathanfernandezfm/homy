import { useRouter } from 'expo-router';
import { type ReactElement, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { spacing } from '../../design/tokens';
import { authClient } from '../../lib/auth-client';
import {
  KNOWN_PUSH_AVAILABILITY,
  PUSH_PROMPT_NEEDS_TAP,
  readPushAvailability,
  requestPushPermission,
} from '../../lib/push';
import type { PushAvailability } from '../../lib/push-types';
import { writeValue } from '../../lib/storage';
import { useTRPCClient } from '../../lib/trpc';
import { Button } from '../../ui/atoms/button';
import { Text } from '../../ui/atoms/text';
import { uiIcons } from '../../ui/icons/registry';
import { CatMascot } from '../../ui/illustrations/cat';
import { InlineNotice } from '../../ui/molecules/inline-notice';
import { SectionHeader } from '../../ui/molecules/section-header';
import { Screen } from '../../ui/organisms/screen';
import { canRegisterToken, pushState } from '../notifications/push-permission';
import { ensurePushTokenRegistered } from '../notifications/push-registration';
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
 * The answer is remembered (`notificationPrimerSeen`). On a phone nothing else
 * happens here: the launch path (`push-registration.tsx`) asks the system on
 * the next launch, for somebody who said yes.
 *
 * A browser is different. It may only show its prompt from inside a tap, so the
 * launch path never asks there — and "Yes, nudge me" *is* a tap, so on the web
 * it asks right here, and registers the subscription if the answer is yes.
 * Where the browser cannot be nudged at all the screen says why (an iPhone tab
 * needs Homy on the Home Screen first; a server may have Web Push off) instead
 * of promising a buzz that will never come.
 */
export function NotificationPrimerContainer(): ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const client = useTRPCClient();
  const session = authClient.useSession();
  const userId = session.data?.user.id ?? null;
  const [saving, setSaving] = useState<NotificationIntent | null>(null);
  /** Known at once on a phone; found out after the first render in a browser. */
  const [availability, setAvailability] = useState<PushAvailability | null>(
    KNOWN_PUSH_AVAILABILITY,
  );

  useEffect(() => {
    if (KNOWN_PUSH_AVAILABILITY !== null) return;
    let cancelled = false;
    void (async () => {
      const found = await readPushAvailability(client);
      if (!cancelled) setAvailability(found);
    })();
    return () => {
      cancelled = true;
    };
  }, [client]);

  const answer = useCallback(
    async (intent: NotificationIntent): Promise<void> => {
      if (saving !== null) return;
      setSaving(intent);
      // Before anything is awaited: the browser's prompt is only allowed while
      // this tap is still being handled.
      const asking =
        intent === 'accepted' && PUSH_PROMPT_NEEDS_TAP && availability === 'available'
          ? requestPushPermission()
          : null;
      // `writeValue` swallows its own failures: losing this preference means the
      // primer is shown once more, which is not worth blocking the last step of
      // onboarding over.
      await writeValue('notificationPrimerSeen', intent);
      const permission = asking === null ? null : await asking;
      if (userId !== null && canRegisterToken(pushState({ capable: true, permission }))) {
        // Not awaited: Home does not need to wait for the push service.
        void ensurePushTokenRegistered(client, userId);
      }
      router.replace('/');
    },
    [availability, client, router, saving, userId],
  );

  const noticeKey = primerNoticeKey(availability);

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

        {noticeKey !== null ? (
          <InlineNotice message={t(noticeKey)} tone="info" icon={uiIcons.bell} />
        ) : null}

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

/**
 * The one line under the explanation: what happens when they say yes, or why
 * nothing can. `null` while a browser is still finding out, so the line does
 * not flash one sentence and then another.
 */
function primerNoticeKey(
  availability: PushAvailability | null,
):
  | 'onboarding.notificationsAsk'
  | 'onboarding.notificationsWeb'
  | 'onboarding.notificationsHomeScreen'
  | 'onboarding.notificationsServerOff'
  | 'onboarding.notificationsUnsupported'
  | null {
  if (!PUSH_PROMPT_NEEDS_TAP) return 'onboarding.notificationsAsk';
  if (availability === 'available') return 'onboarding.notificationsWeb';
  if (availability === 'needs_home_screen') return 'onboarding.notificationsHomeScreen';
  if (availability === 'server_disabled') return 'onboarding.notificationsServerOff';
  if (availability === 'unsupported') return 'onboarding.notificationsUnsupported';
  return null;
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
