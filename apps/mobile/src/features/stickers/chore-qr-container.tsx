import { buildQrPayload } from '@hofy/domain';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { spacing } from '../../design/tokens';
import { API_URL } from '../../lib/env';
import { translateChoreName } from '../../lib/i18n/chore-name';
import { useTRPC } from '../../lib/trpc';
import { useActiveHouseholdId } from '../../state/household-store';
import { Button } from '../../ui/atoms/button';
import { Card } from '../../ui/atoms/card';
import { QrCode } from '../../ui/atoms/qr-code';
import { Skeleton } from '../../ui/atoms/skeleton';
import { Text } from '../../ui/atoms/text';
import { uiIcons } from '../../ui/icons/registry';
import { BackLink } from '../../ui/molecules/back-link';
import { EmptyState } from '../../ui/molecules/empty-state';
import { SectionHeader } from '../../ui/molecules/section-header';
import { Screen } from '../../ui/organisms/screen';
import { useGateReady } from '../session/gate-ready';

export interface ChoreQrContainerProps {
  readonly choreId: string;
}

/** Big enough to scan off a phone screen from across a kitchen. */
const QR_SIZE = 240;

/**
 * One chore's sticker, on screen.
 *
 * Useful on its own: a sticker held up on a phone scans exactly like a printed
 * one, which is how a household tries the whole QR flow before spending a sheet
 * of label paper on it. The token is printed underneath because a QR that will
 * not read is still a chore somebody can type in by hand (`features/scan`).
 *
 * Small enough to be one file: it queries one thing and draws it. There is no
 * model to build and nothing to decide, so a separate view would be a prop list
 * copied out of the component below it.
 */
export function ChoreQrContainer({ choreId }: ChoreQrContainerProps): ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const trpc = useTRPC();
  const ready = useGateReady();
  const householdId = useActiveHouseholdId();

  const chore = useQuery({
    ...trpc.chores.get.queryOptions({ householdId: householdId ?? '', choreId }),
    enabled: ready && householdId !== null,
  });

  const view = chore.data;
  const name = view === undefined ? '' : translateChoreName(t, view.chore.name);
  const payload = view === undefined ? null : buildQrPayload(API_URL, view.chore.qrToken);

  return (
    <Screen sprig="olive" testID="screen-chore-qr">
      <View style={styles.page}>
        <BackLink
          label={t('common.back')}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/chores'))}
          testID="qr-back"
        />

        <SectionHeader title={t('chores.qrTitle')} caption={t('chores.qrBody')} />

        {chore.isError ? (
          <EmptyState
            title={t('chores.notFoundTitle')}
            body={t('chores.notFoundBody')}
            pose="sitting"
            sprig={null}
            testID="qr-not-found"
          />
        ) : null}

        {view === undefined && !chore.isError ? (
          <Skeleton height={QR_SIZE} radiusToken="md" />
        ) : null}

        {view !== undefined && payload !== null ? (
          <>
            <Card padding="xl">
              <View style={styles.sticker}>
                <QrCode
                  value={payload}
                  size={QR_SIZE}
                  accessibilityLabel={t('chores.qrTitle')}
                  testID="qr-code"
                />
                <Text variant="heading" align="center" testID="qr-name">
                  {name}
                </Text>
                {/*
                  The token, not the whole URL: it is what somebody reads out
                  over the phone or types into the scanner's manual field, and
                  a self-hosted origin printed under every sticker is noise.
                */}
                <Text variant="caption" align="center" testID="qr-token">
                  {view.chore.qrToken}
                </Text>
              </View>
            </Card>

            <Button
              label={t('stickers.print')}
              onPress={() => router.push({ pathname: '/stickers', params: { choreId } })}
              icon={uiIcons.print}
              fullWidth
              testID="qr-print"
            />
          </>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    gap: spacing.xl,
  },
  sticker: {
    alignItems: 'center',
    gap: spacing.md,
  },
});
