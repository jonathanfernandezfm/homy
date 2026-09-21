import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { spacing } from '../../design/tokens';
import { Button } from '../../ui/atoms/button';
import { Skeleton } from '../../ui/atoms/skeleton';
import { Text } from '../../ui/atoms/text';
import { uiIcons } from '../../ui/icons/registry';
import { BackLink } from '../../ui/molecules/back-link';
import { InlineNotice } from '../../ui/molecules/inline-notice';
import { SectionHeader } from '../../ui/molecules/section-header';
import { SwitchRow } from '../../ui/molecules/switch-row';
import { Screen } from '../../ui/organisms/screen';
import type { NotificationPrefKey } from './pref-drafts';

export interface PrefSwitchModel {
  readonly key: NotificationPrefKey;
  readonly title: string;
  readonly subtitle: string;
  readonly value: boolean;
  readonly disabled: boolean;
}

export interface NotificationSettingsViewProps {
  readonly state: 'loading' | 'error' | 'ready';
  readonly switches: readonly PrefSwitchModel[];
  /** What the operating system currently says, already worded. */
  readonly permissionMessage: string;
  /** `info` while everything is fine, `warning` when the phone is in the way. */
  readonly permissionTone: 'info' | 'warning';
  /** The one thing that can be done about it, or `null`. */
  readonly permissionAction: { readonly label: string; readonly onPress: () => void } | null;
  readonly permissionBusy: boolean;
  /** Shown under the switches only where a token could ever exist. */
  readonly showFootnote: boolean;
  readonly notice: { readonly tone: 'success' | 'danger'; readonly message: string } | null;
  readonly onToggle: (key: NotificationPrefKey) => void;
  readonly onBack: () => void;
  readonly onRetry: () => void;
}

/**
 * Nudges: the four per-household switches, and what the phone has to say about
 * them.
 *
 * Two sections on purpose, and in this order. The switches are Hofy's own
 * promise — "I will not tell you about this" — and they are per household
 * (preferences live on the membership, spec §5), so they belong to the house
 * somebody is currently in. The permission below is the device's veto over all
 * four of them at once, and pretending the switches are the whole story is how
 * an app ends up being told it is broken when it is the phone that said no.
 */
export function NotificationSettingsView({
  state,
  switches,
  permissionMessage,
  permissionTone,
  permissionAction,
  permissionBusy,
  showFootnote,
  notice,
  onToggle,
  onBack,
  onRetry,
}: NotificationSettingsViewProps): ReactElement {
  const { t } = useTranslation();

  return (
    <Screen sprig="olive" testID="screen-notification-settings">
      <View style={styles.page}>
        <BackLink label={t('common.back')} onPress={onBack} testID="notification-settings-back" />
        <SectionHeader
          title={t('settings.notificationsTitle')}
          caption={t('settings.notificationsCaption')}
        />

        {notice === null ? null : <InlineNotice tone={notice.tone} message={notice.message} />}

        <View style={styles.section}>
          <SectionHeader title={t('settings.prefsSection')} caption={t('settings.prefsCaption')} />
          {state === 'loading' ? (
            <>
              <Skeleton height={64} radiusToken="sm" />
              <Skeleton height={64} radiusToken="sm" />
              <Skeleton height={64} radiusToken="sm" />
              <Skeleton height={64} radiusToken="sm" />
            </>
          ) : null}
          {state === 'error' ? (
            <>
              <InlineNotice tone="danger" message={t('settings.prefsLoadFailed')} />
              <Button label={t('common.retry')} onPress={onRetry} variant="secondary" fullWidth />
            </>
          ) : null}
          {state === 'ready'
            ? switches.map((entry) => (
                <SwitchRow
                  key={entry.key}
                  title={entry.title}
                  subtitle={entry.subtitle}
                  value={entry.value}
                  disabled={entry.disabled}
                  onValueChange={() => onToggle(entry.key)}
                  testID={`pref-${entry.key}`}
                />
              ))
            : null}
          {showFootnote && state === 'ready' ? (
            <Text variant="caption">{t('settings.permissionFootnote')}</Text>
          ) : null}
        </View>

        <View style={styles.section}>
          <SectionHeader
            title={t('settings.permissionSection')}
            caption={t('settings.permissionCaption')}
          />
          {/*
           * No card around this. `InlineNotice` already draws its own tinted
           * panel, and wrapping one in a second sheet of paper gave the section
           * a border inside a border with nothing between them.
           */}
          <View style={styles.permission}>
            <InlineNotice
              tone={permissionTone}
              message={permissionMessage}
              icon={uiIcons.bell}
              testID="push-permission"
            />
            {permissionAction === null ? null : (
              <Button
                label={permissionAction.label}
                onPress={permissionAction.onPress}
                loading={permissionBusy}
                fullWidth
                testID="push-permission-action"
              />
            )}
          </View>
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
  permission: {
    gap: spacing.md,
  },
});
