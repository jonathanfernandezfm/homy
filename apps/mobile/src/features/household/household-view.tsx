import type { ReactElement, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { spacing } from '../../design/tokens';
import { Avatar } from '../../ui/atoms/avatar';
import { Button } from '../../ui/atoms/button';
import { Card } from '../../ui/atoms/card';
import { PointsBadge } from '../../ui/atoms/points-badge';
import { Skeleton } from '../../ui/atoms/skeleton';
import { Text } from '../../ui/atoms/text';
import { uiIcons } from '../../ui/icons/registry';
import { InlineNotice } from '../../ui/molecules/inline-notice';
import { ListRow } from '../../ui/molecules/list-row';
import { SectionHeader } from '../../ui/molecules/section-header';
import { Screen } from '../../ui/organisms/screen';

/**
 * Home base, drawn: the people, the code, the doors out of here.
 *
 * No queries, no mutations, no router — every sentence that depends on data
 * arrives already worded, and every tap is a callback. The only `t` calls left
 * are this screen's own furniture: section titles, button labels, the empty
 * state.
 *
 * The order of the page is the order of how often it is needed: who is here,
 * how to let somebody else in, what this home is set to, where everything else
 * lives, and — last, and quietly — the two ways of leaving.
 */

export type HouseholdSectionState = 'loading' | 'error' | 'ready';

export interface MemberCardModel {
  readonly memberId: string;
  readonly name: string;
  /** Already the accessible avatar hue (`member-list.ts`). */
  readonly color: string;
  /** "Owner" or "Member", with "You" folded in when it is the reader. */
  readonly roleLabel: string;
  readonly pointsLabel: string;
  readonly points: number;
  readonly isYou: boolean;
  /** Whether tapping the row opens what can be done about this person. */
  readonly selectable: boolean;
}

export interface HouseholdViewProps {
  readonly state: HouseholdSectionState;
  readonly householdName: string | null;
  readonly isOwner: boolean;
  readonly members: readonly MemberCardModel[];
  /** The invite code in its display form, `XXXX-XXXX`. */
  readonly inviteCode: string | null;
  /** "Time zone · Europe · Madrid", already built. */
  readonly timezoneLabel: string | null;
  /** "Reminds at 09:00 unless a chore says otherwise", already built. */
  readonly reminderLabel: string | null;
  /**
   * What this platform can actually put on a home screen, already worded
   * (`features/homescreen/`). One paragraph, because a widget nobody can find
   * is the most common reason a widget is thought to be broken.
   */
  readonly homeScreenBody: string;
  /** A short word about something that just happened. Cleared by the container. */
  readonly notice: { readonly tone: 'success' | 'danger'; readonly message: string } | null;
  readonly regenerating: boolean;
  readonly onRetry: () => void;
  readonly onSwitchHousehold: () => void;
  readonly onCopyCode: () => void;
  readonly onShareCode: () => void;
  readonly onRegenerateCode: () => void;
  readonly onEditSettings: () => void;
  readonly onSelectMember: (memberId: string) => void;
  readonly onOpenChores: () => void;
  readonly onOpenStickers: () => void;
  readonly onOpenNotifications: () => void;
  readonly onOpenProfile: () => void;
  readonly onLeave: () => void;
  readonly onSignOut: () => void;
  /** The confirmations and the settings form, when one is open. */
  readonly sheets?: ReactNode;
}

export function HouseholdView({
  state,
  householdName,
  isOwner,
  members,
  inviteCode,
  timezoneLabel,
  reminderLabel,
  homeScreenBody,
  notice,
  regenerating,
  onRetry,
  onSwitchHousehold,
  onCopyCode,
  onShareCode,
  onRegenerateCode,
  onEditSettings,
  onSelectMember,
  onOpenChores,
  onOpenStickers,
  onOpenNotifications,
  onOpenProfile,
  onLeave,
  onSignOut,
  sheets,
}: HouseholdViewProps): ReactElement {
  const { t } = useTranslation();

  return (
    <Screen sprig="lavender" testID="screen-household">
      <View style={styles.page}>
        <View style={styles.header}>
          <Text variant="title" testID="household-name">
            {householdName ?? t('household.title')}
          </Text>
          <Text variant="sectionCaption">{t('household.caption')}</Text>
        </View>

        <Button
          label={t('household.switchHousehold')}
          onPress={onSwitchHousehold}
          variant="secondary"
          icon={uiIcons.household}
          fullWidth
          testID="household-switch"
        />

        {notice === null ? null : (
          <InlineNotice tone={notice.tone} message={notice.message} testID="household-notice" />
        )}

        {state === 'error' ? (
          <View style={styles.section}>
            <InlineNotice tone="danger" message={t('household.loadFailed')} />
            <Button label={t('common.retry')} onPress={onRetry} variant="secondary" fullWidth />
          </View>
        ) : null}

        {/* ------------------------------------------------------- members */}
        <View style={styles.section}>
          <SectionHeader title={t('household.members')} caption={t('household.membersCaption')} />
          {state === 'loading' ? (
            <View style={styles.section}>
              <Skeleton height={64} radiusToken="sm" />
              <Skeleton height={64} radiusToken="sm" />
            </View>
          ) : (
            members.map((member) => (
              <ListRow
                key={member.memberId}
                title={member.name}
                subtitle={member.roleLabel}
                leading={<Avatar name={member.name} color={member.color} size="md" />}
                trailing={
                  <PointsBadge
                    points={member.points}
                    size="sm"
                    accessibilityLabel={member.pointsLabel}
                  />
                }
                accessibilityLabel={`${member.name}, ${member.roleLabel}, ${member.pointsLabel}`}
                accessibilityHint={member.selectable ? t('household.memberHint') : undefined}
                onPress={member.selectable ? () => onSelectMember(member.memberId) : undefined}
                showChevron={false}
                testID={`member-${member.memberId}`}
              />
            ))
          )}
        </View>

        {/* -------------------------------------------------------- invite */}
        <View style={styles.section}>
          <SectionHeader title={t('household.invite')} caption={t('household.inviteCaption')} />
          <Card tone="sage" padding="lg">
            <View style={styles.invite}>
              <Text variant="body" tone="forest">
                {t('household.inviteBody')}
              </Text>
              {inviteCode === null ? (
                <Skeleton height={44} radiusToken="sm" />
              ) : (
                <Text
                  variant="display"
                  align="center"
                  accessibilityLabel={inviteCode.split('').join(' ')}
                  testID="invite-code"
                >
                  {inviteCode}
                </Text>
              )}
              {/* Paired actions share the row; see `manage-chores-view`. */}
              <View style={styles.inviteActions}>
                <View style={styles.inviteAction}>
                  <Button
                    label={t('household.copyCode')}
                    onPress={onCopyCode}
                    variant="primary"
                    icon={uiIcons.copy}
                    disabled={inviteCode === null}
                    fullWidth
                    testID="invite-copy"
                  />
                </View>
                <View style={styles.inviteAction}>
                  <Button
                    label={t('household.share')}
                    onPress={onShareCode}
                    variant="secondary"
                    icon={uiIcons.share}
                    disabled={inviteCode === null}
                    fullWidth
                    testID="invite-share"
                  />
                </View>
              </View>
              {isOwner ? (
                <Button
                  label={t('household.regenerate')}
                  onPress={onRegenerateCode}
                  variant="ghost"
                  loading={regenerating}
                  disabled={inviteCode === null}
                  testID="invite-regenerate"
                />
              ) : null}
            </View>
          </Card>
        </View>

        {/* ------------------------------------------------------ the home */}
        <View style={styles.section}>
          <SectionHeader
            title={t('household.settingsTitle')}
            caption={t('household.settingsCaption')}
          />
          <ListRow
            title={householdName ?? t('household.title')}
            subtitle={timezoneLabel ?? undefined}
            showChevron={false}
            testID="household-summary"
          />
          {reminderLabel === null ? null : (
            <ListRow
              title={t('household.reminderLabel')}
              subtitle={reminderLabel}
              showChevron={false}
            />
          )}
          {isOwner ? (
            <Button
              label={t('household.editSettings')}
              onPress={onEditSettings}
              variant="secondary"
              icon={uiIcons.settings}
              fullWidth
              disabled={state !== 'ready'}
              testID="household-edit"
            />
          ) : (
            <Text variant="caption">{t('household.ownerOnly')}</Text>
          )}
        </View>

        {/* ---------------------------------------------- everything else */}
        <View style={styles.section}>
          <SectionHeader title={t('household.settings')} />
          <ListRow
            title={t('household.chores')}
            subtitle={t('chores.manageCaption')}
            onPress={onOpenChores}
            testID="link-chores"
          />
          <ListRow
            title={t('household.stickers')}
            subtitle={t('stickers.caption')}
            onPress={onOpenStickers}
            testID="link-stickers"
          />
          <ListRow
            title={t('settings.notificationsTitle')}
            subtitle={t('settings.notificationsCaption')}
            onPress={onOpenNotifications}
            testID="link-notifications"
          />
          <ListRow
            title={t('settings.profileTitle')}
            subtitle={t('settings.profileCaption')}
            onPress={onOpenProfile}
            testID="link-profile"
          />
        </View>

        {/* -------------------------------------------- the home screen */}
        <View style={styles.section}>
          <SectionHeader title={t('widget.title')} caption={t('widget.caption')} />
          <Card padding="lg">
            <View style={styles.section}>
              <Text variant="body" testID="home-screen-body">
                {homeScreenBody}
              </Text>
              <Text variant="caption">{t('widget.favouritesHint')}</Text>
            </View>
          </Card>
        </View>

        {/* ----------------------------------------------- the two exits */}
        <View style={styles.exits}>
          <Button
            label={t('household.leave')}
            onPress={onLeave}
            variant="ghost"
            icon={uiIcons.leave}
            fullWidth
            disabled={state !== 'ready'}
            testID="household-leave"
          />
          <Button
            label={t('auth.signOut')}
            onPress={onSignOut}
            variant="ghost"
            accessibilityHint={t('household.signOutHint')}
            fullWidth
            testID="household-sign-out"
          />
        </View>
      </View>
      {sheets}
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    gap: spacing.xl,
  },
  header: {
    gap: spacing.xs,
  },
  section: {
    gap: spacing.md,
  },
  invite: {
    gap: spacing.md,
  },
  inviteActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  inviteAction: {
    flexGrow: 1,
    flexBasis: 'auto',
    minWidth: 0,
  },
  exits: {
    gap: spacing.xs,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
  },
});
