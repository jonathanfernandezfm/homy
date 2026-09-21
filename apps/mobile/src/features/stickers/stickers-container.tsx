import { buildQrPayload } from '@hofy/domain';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { type ReactElement, useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { API_URL } from '../../lib/env';
import { translateChoreName } from '../../lib/i18n/chore-name';
import { useTRPC } from '../../lib/trpc';
import { useActiveHouseholdId } from '../../state/household-store';
import { useGateReady } from '../session/gate-ready';
import { CAN_PRINT_STICKERS, printStickerDocument } from './print-sheet';
import { buildStickerDocument, type StickerItem } from './sticker-document';
import { pageCount, STICKERS_PER_PAGE } from './sticker-sheet';
import { type StickerChoiceModel, StickersView } from './stickers-view';

/**
 * The printable sheet: which chores go on it, what it will look like, and the
 * one button that puts it in front of a printer.
 *
 * Only active chores are offered. A retired chore's sticker still resolves on
 * the server — the token outlives the chore, which is what keeps an old sticker
 * on a cupboard door from becoming a broken link — but printing a fresh one for
 * a chore the household has retired is not a thing anybody means to do.
 *
 * The sticker URL is built by `buildQrPayload` from `@hofy/domain`, the same
 * function the API's own landing page is reached through: the sticker and the
 * scanner agree because they are the same rule, not because two files match.
 */
export function StickersContainer(): ReactElement {
  const { t } = useTranslation();
  const router = useRouter();
  const trpc = useTRPC();
  const ready = useGateReady();
  const householdId = useActiveHouseholdId();
  /** `/stickers?choreId=…` — arriving from one chore preselects just that one. */
  const { choreId } = useLocalSearchParams<{ choreId?: string }>();

  const enabled = ready && householdId !== null;
  const scope = { householdId: householdId ?? '' };

  const household = useQuery({ ...trpc.households.get.queryOptions(scope), enabled });
  const chores = useQuery({ ...trpc.chores.list.queryOptions(scope), enabled });

  /** `null` until somebody chooses: the default depends on data not yet here. */
  const [chosen, setChosen] = useState<readonly string[] | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const available = useMemo(() => (chores.data ?? []).map((entry) => entry.chore), [chores.data]);

  /**
   * What is ticked before anybody touches anything: the one chore this screen
   * was opened from, or — when it was opened from the manage screen — every
   * chore, because "print the lot" is what a first sheet is for.
   */
  const selected = useMemo((): readonly string[] => {
    if (chosen !== null) return chosen;
    if (typeof choreId === 'string' && choreId.length > 0) {
      return available.some((chore) => chore.id === choreId) ? [choreId] : [];
    }
    return available.map((chore) => chore.id);
  }, [available, choreId, chosen]);

  const toggle = useCallback(
    (id: string) => {
      setFailure(null);
      setChosen(() => {
        const next = new Set(selected);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        // Household order, never tap order: the sheet is read left to right and
        // a grid that reshuffles as it is ticked is impossible to check.
        return available.filter((chore) => next.has(chore.id)).map((chore) => chore.id);
      });
    },
    [available, selected],
  );

  const items = useMemo((): readonly StickerItem[] => {
    const picked = new Set(selected);
    return available
      .filter((chore) => picked.has(chore.id))
      .map((chore) => ({
        name: translateChoreName(t, chore.name),
        payload: buildQrPayload(API_URL, chore.qrToken),
      }));
  }, [available, selected, t]);

  const choices = useMemo(
    (): readonly StickerChoiceModel[] =>
      available.map((chore) => ({
        key: chore.id,
        iconKey: chore.iconKey,
        name: translateChoreName(t, chore.name),
        selected: selected.includes(chore.id),
        onToggle: () => toggle(chore.id),
      })),
    [available, selected, t, toggle],
  );

  const print = useCallback(() => {
    if (items.length === 0) return;
    setFailure(null);
    const opened = printStickerDocument(
      buildStickerDocument({
        title: t('stickers.documentTitle', {
          household: household.data?.household.name ?? t('app.name'),
        }),
        items,
        cutHint: t('stickers.cutHint'),
      }),
    );
    if (!opened) setFailure(t('stickers.printFailed'));
  }, [household.data, items, t]);

  const sheets = pageCount(items.length, STICKERS_PER_PAGE);
  const state = chores.data !== undefined ? 'ready' : chores.isError ? 'error' : 'loading';

  return (
    <StickersView
      state={state}
      choices={choices}
      items={items}
      sheetsLabel={
        sheets === 1 ? t('stickers.sheetsOne') : t('stickers.sheetsMany', { count: sheets })
      }
      selectedLabel={t('stickers.selectedCount', { count: items.length })}
      canPrint={CAN_PRINT_STICKERS}
      failure={failure}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/chores'))}
      onSelectAll={() => setChosen(available.map((chore) => chore.id))}
      onClear={() => setChosen([])}
      onPrint={print}
      onRetry={() => {
        void chores.refetch();
        void household.refetch();
      }}
    />
  );
}
