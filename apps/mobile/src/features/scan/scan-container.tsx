import { useRouter } from 'expo-router';
import { type ReactElement, useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Platform, StyleSheet, View } from 'react-native';
import { colors, spacing } from '../../design/tokens';
import { Button } from '../../ui/atoms/button';
import { Text } from '../../ui/atoms/text';
import { TextField } from '../../ui/atoms/text-field';
import { uiIcons } from '../../ui/icons/registry';
import { BackLink } from '../../ui/molecules/back-link';
import { InlineNotice } from '../../ui/molecules/inline-notice';
import { SectionHeader } from '../../ui/molecules/section-header';
import { Screen } from '../../ui/organisms/screen';
import { useLogger } from '../logging/use-logger';
import { useGateReady } from '../session/gate-ready';
import { CameraScanner, useCameraScanner } from './camera-scanner';
import { offersManualEntry, scannerState } from './camera-support';
import { ScanFrame } from './scan-frame';
import { readScan, type ScanOrigin } from './scan-input';

/** The longest thing anybody could paste in: a sticker URL, not a document. */
const MANUAL_MAX = 256;

/**
 * "Point at a sticker" — and, when there is nothing to point with, "type the
 * code".
 *
 * The screen exists in five states and never pretends to be in a better one
 * (`camera-support.ts`). The manual entry underneath is not a consolation prize:
 * a scuffed QR still has its token printed under it, a code can be read out over
 * the phone, and it is the only way this flow can be exercised in the browser
 * preview, which is where it is verified (spec §8).
 */
export function ScanContainer(): ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const camera = useCameraScanner();
  const state = scannerState(camera);
  const { logToken } = useLogger();
  /**
   * The same gate every guarded screen waits for (T8 convention). This one is a
   * *mutation* rather than a query, which makes firing early worse, not better:
   * a scan sent on behalf of somebody the gate is about to send back to sign-in
   * would be a chore logged under a session that is on its way out.
   */
  const ready = useGateReady();

  const [code, setCode] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  /** Stops the camera the moment a code is taken, so one sticker is one log. */
  const [taken, setTaken] = useState(false);
  /**
   * The synchronous half of the same guard: `onBarcodeScanned` fires several
   * times a second and a state update does not land between two of those frames.
   */
  const claimed = useRef(false);

  const submit = useCallback(
    (raw: string, origin: ScanOrigin): void => {
      if (!ready || claimed.current) return;
      const reading = readScan(raw, origin);
      if (reading.kind === 'invalid') {
        // Only worth saying for something typed: a camera reading a bar code on
        // the flour bag behind the sticker should keep looking, not complain.
        if (origin === 'manual') setProblem(t('logging.scanInvalid'));
        return;
      }
      claimed.current = true;
      setTaken(true);
      if (!logToken(reading.token, reading.source)) {
        // Something else is already in flight; let the camera keep looking
        // rather than stranding the screen on a log that was never sent.
        claimed.current = false;
        setTaken(false);
        return;
      }
      setProblem(null);
      // `replace`: the scanner has done its job, and dismissing the sheet should
      // land on Home rather than on a camera pointed at a cupboard.
      router.replace('/log-success');
    },
    [logToken, ready, router, t],
  );

  const onScan = useCallback((data: string) => submit(data, 'camera'), [submit]);
  const onManualSubmit = useCallback(() => submit(code, 'manual'), [code, submit]);

  return (
    <Screen
      sprig="olive"
      sprigSide="left"
      avoidKeyboard
      edges={['top', 'left', 'right', 'bottom']}
      testID="screen-scan"
    >
      <View style={styles.wrapper}>
        <BackLink
          label={t('common.close')}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          icon={uiIcons.close}
        />
        <SectionHeader title={t('logging.scanTitle')} caption={t('logging.scanCaption')} />

        {state === 'ready' ? (
          <ScanFrame hint={t('logging.scanFrameHint')}>
            <CameraScanner onScan={onScan} paused={taken || !ready} />
          </ScanFrame>
        ) : (
          <CameraNotice state={state} onAllow={camera.request} />
        )}

        {offersManualEntry(state) ? (
          <View style={styles.manual}>
            <SectionHeader title={t('logging.manualTitle')} caption={t('logging.manualBody')} />
            <TextField
              label={t('logging.manualLabel')}
              value={code}
              onChangeText={(next) => {
                setCode(next);
                setProblem(null);
              }}
              placeholder={t('logging.manualPlaceholder')}
              error={problem}
              autoCapitalize="none"
              autoComplete="off"
              maxLength={MANUAL_MAX}
              returnKeyType="go"
              onSubmitEditing={onManualSubmit}
              testID="manual-code"
            />
            <Button
              label={t('logging.manualSubmit')}
              onPress={onManualSubmit}
              disabled={!ready || code.trim().length === 0}
              size="lg"
              fullWidth
              testID="submit-manual-code"
            />
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

/** What the screen says when the camera is not available, in its own words. */
function CameraNotice({
  state,
  onAllow,
}: {
  readonly state: ReturnType<typeof scannerState>;
  readonly onAllow: () => void;
}): ReactElement | null {
  const { t } = useTranslation();

  if (state === 'checking') {
    return (
      <Text variant="body" tone="inkSoft">
        {t('common.loading')}
      </Text>
    );
  }

  if (state === 'unsupported') {
    return (
      <InlineNotice
        tone="info"
        title={t('logging.scanUnsupportedTitle')}
        message={t('logging.scanUnsupportedBody')}
        icon={uiIcons.camera}
        testID="scan-unsupported"
      />
    );
  }

  if (state === 'blocked') {
    return (
      <View style={styles.permission}>
        <InlineNotice
          tone="warning"
          title={t('logging.scanBlockedTitle')}
          message={t('logging.scanBlockedBody')}
          icon={uiIcons.camera}
          testID="scan-blocked"
        />
        {/*
         * Only where there is somewhere to go. `Linking.openSettings` is a
         * native call, and a button that does nothing is worse than no button —
         * which is also why the copy above stands on its own without it.
         */}
        {Platform.OS === 'web' ? null : (
          <Button
            label={t('logging.scanOpenSettings')}
            onPress={() => {
              void Linking.openSettings();
            }}
            variant="secondary"
            icon={uiIcons.settings}
            fullWidth
            testID="open-camera-settings"
          />
        )}
      </View>
    );
  }

  return (
    <View style={styles.permission}>
      <InlineNotice
        tone="info"
        title={t('logging.scanPermissionTitle')}
        message={t('logging.scanPermissionBody')}
        icon={uiIcons.camera}
        testID="scan-permission"
      />
      <Button
        label={t('logging.scanPermissionAsk')}
        onPress={onAllow}
        icon={uiIcons.camera}
        fullWidth
        testID="allow-camera"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    gap: spacing.lg,
  },
  manual: {
    gap: spacing.md,
    paddingBottom: spacing.xl,
    borderTopColor: colors.border,
  },
  permission: {
    gap: spacing.md,
  },
});
