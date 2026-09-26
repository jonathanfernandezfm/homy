import { MEMBER_COLORS } from '@homy/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { type ReactElement, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { memberAvatarColors } from '../../design/tokens';
import { deviceLanguage, setLanguage } from '../../lib/i18n';
import { errorMessageForReason } from '../../lib/i18n/errors';
import {
  DEFAULT_LANGUAGE_PREFERENCE,
  effectiveLanguage,
  LANGUAGE_PREFERENCES,
  type LanguagePreference,
  localeUpdateFor,
} from '../../lib/i18n/language-preference';
import { persistLanguagePreference, readLanguagePreference } from '../../lib/i18n/language-store';
import { reasonOf, useTRPC } from '../../lib/trpc';
import { avatarColorFor } from '../household/member-list';
import { useGateReady } from '../session/gate-ready';
import { type ColourOption, ProfileView } from './profile-view';

/**
 * You: the name the household sees, the colour you are drawn in, and the
 * language Homy speaks.
 *
 * Three writes with three different shapes, and the differences are deliberate:
 *
 * - **Name** is saved by a button. It is a text field, and a write on every
 *   keystroke would be both a lie about what is saved and a great many writes.
 * - **Colour** is saved on the tap, optimistically. It is a closed choice of
 *   six, the swatch has to fill in under the finger, and a refusal simply puts
 *   the previous one back.
 * - **Language** changes the app *first* and tells the server afterwards. The
 *   screen has to answer the tap immediately — that is the whole proof it
 *   worked — and the server copy exists only so push notifications are written
 *   in the same language (spec §5). When that second write fails, the app stays
 *   in the chosen language and says plainly that nudges may arrive in the old
 *   one.
 */
export function ProfileContainer(): ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const ready = useGateReady();

  const me = useQuery({ ...trpc.me.get.queryOptions(), enabled: ready });
  const update = useMutation(trpc.me.update.mutationOptions());

  const [name, setName] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [colour, setColour] = useState<string | null>(null);
  const [preference, setPreference] = useState<LanguagePreference>(DEFAULT_LANGUAGE_PREFERENCE);
  const [notice, setNotice] = useState<{
    tone: 'success' | 'danger';
    message: string;
  } | null>(null);
  /** One profile write at a time, from the tap to the answer. */
  const busy = useRef(false);
  const [savingName, setSavingName] = useState(false);

  /** The stored preference, read once; the chips draw from it. */
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const stored = await readLanguagePreference();
      if (!cancelled) setPreference(stored);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const profile = me.data ?? null;
  const shownName = name ?? profile?.name ?? '';
  const shownColour = colour ?? profile?.avatarColor ?? MEMBER_COLORS[0];

  const saveName = useCallback(() => {
    if (!ready || busy.current) return;
    const trimmed = shownName.trim();
    if (trimmed.length === 0) {
      setNameError(t('auth.validation.nameRequired'));
      return;
    }
    setNameError(null);
    busy.current = true;
    setSavingName(true);
    setNotice(null);

    void (async () => {
      try {
        const answer = await update.mutateAsync({ name: trimmed });
        queryClient.setQueryData(trpc.me.get.queryKey(), answer);
        // Stats names every member in every household the person is in.
        void queryClient.invalidateQueries(trpc.stats.summary.pathFilter());
        setName(answer.name);
        setNotice({ tone: 'success', message: t('settings.profileSaved') });
      } catch (error) {
        setNotice({ tone: 'danger', message: errorMessageForReason(t, reasonOf(error)) });
      } finally {
        busy.current = false;
        setSavingName(false);
      }
    })();
  }, [queryClient, ready, shownName, t, trpc.me, trpc.stats.summary, update]);

  const selectColour = useCallback(
    (value: string) => {
      if (!ready || busy.current) return;
      const previous = shownColour;
      // Optimistic: six swatches, one of which has to light up at once.
      setColour(value);
      busy.current = true;
      setNotice(null);

      void (async () => {
        try {
          const answer = await update.mutateAsync({
            avatarColor: value as (typeof MEMBER_COLORS)[number],
          });
          queryClient.setQueryData(trpc.me.get.queryKey(), answer);
          void queryClient.invalidateQueries(trpc.stats.summary.pathFilter());
          setColour(answer.avatarColor);
        } catch (error) {
          // The rollback is one assignment, because the swatch is derived.
          setColour(previous);
          setNotice({ tone: 'danger', message: errorMessageForReason(t, reasonOf(error)) });
        } finally {
          busy.current = false;
        }
      })();
    },
    [queryClient, ready, shownColour, t, trpc.me, trpc.stats.summary, update],
  );

  const selectLanguage = useCallback(
    (value: LanguagePreference) => {
      const next = effectiveLanguage(value, deviceLanguage());
      // The app first, and without waiting for anything: this screen is written
      // in the language it is about, so the tap has to rewrite it.
      setPreference(value);
      setLanguage(next);
      setNotice(null);
      void persistLanguagePreference(value);

      if (!ready) return;
      const locale = localeUpdateFor(next, profile?.locale);
      if (locale === null) return;

      void (async () => {
        try {
          const answer = await update.mutateAsync({ locale });
          queryClient.setQueryData(trpc.me.get.queryKey(), answer);
        } catch {
          setNotice({ tone: 'danger', message: t('settings.languageFailed') });
        }
      })();
    },
    [profile?.locale, queryClient, ready, t, trpc.me, update],
  );

  const colours: ColourOption[] = MEMBER_COLORS.map((value, index) => ({
    value,
    display: memberAvatarColors[index] ?? value,
    label: t('settings.colourOption', { number: index + 1 }),
    selected: value === shownColour,
  }));

  const languageOptions = LANGUAGE_PREFERENCES.map((value) => ({
    value,
    label:
      value === 'device'
        ? t('settings.languageDevice')
        : value === 'en'
          ? t('common.english')
          : t('common.spanish'),
  }));

  return (
    <ProfileView
      state={me.data !== undefined ? 'ready' : me.isError ? 'error' : 'loading'}
      name={shownName}
      nameError={nameError}
      email={profile?.email ?? null}
      previewColor={avatarColorFor(shownColour, profile?.id ?? shownColour)}
      colours={colours}
      language={preference}
      languageOptions={languageOptions}
      savingName={savingName}
      notice={notice}
      onNameChange={(value) => {
        setNameError(null);
        setName(value);
      }}
      onSaveName={saveName}
      onSelectColour={selectColour}
      onSelectLanguage={selectLanguage}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/household'))}
      onRetry={() => void me.refetch()}
    />
  );
}
