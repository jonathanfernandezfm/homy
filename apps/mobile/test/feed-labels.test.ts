import { parseLocalDate } from '@hofy/domain';
import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import {
  entryTimeLabel,
  kudosCountLabel,
  logMetaLabel,
  passMetaLabel,
  personLabel,
  sourceLabel,
} from '../src/features/activity/feed-labels';
import { balanceSummary, seriesSummary, shareSummary } from '../src/features/stats/stats-labels';
import { dayHeadingLabel, longDateLabel, shortDateLabel } from '../src/lib/i18n/dates';

const t = ((key: string, values?: Record<string, unknown>) =>
  values === undefined ? key : `${key}(${JSON.stringify(values)})`) as unknown as TFunction;

const MADRID = 'Europe/Madrid';
const NOW = new Date('2026-09-20T12:00:00Z');

describe('entryTimeLabel', () => {
  it('calls the last minute "just now"', () => {
    expect(entryTimeLabel(t, new Date('2026-09-20T11:59:30Z'), NOW, MADRID)).toBe(
      'activity.justNow',
    );
  });

  it('counts minutes inside the hour', () => {
    expect(entryTimeLabel(t, new Date('2026-09-20T11:48:00Z'), NOW, MADRID)).toBe(
      'activity.minutesAgo({"count":12})',
    );
  });

  it('counts hours up to six of them', () => {
    expect(entryTimeLabel(t, new Date('2026-09-20T09:00:00Z'), NOW, MADRID)).toBe(
      'activity.hoursAgo({"count":3})',
    );
  });

  it('shows the household clock once it is older than that', () => {
    // 02:00 UTC is 04:00 in Madrid, whatever the reader's own zone is.
    expect(entryTimeLabel(t, new Date('2026-09-20T02:00:00Z'), NOW, MADRID)).toBe('04:00');
  });

  it('does not report a negative age when the device clock is behind', () => {
    expect(entryTimeLabel(t, new Date('2026-09-20T12:00:09Z'), NOW, MADRID)).toBe(
      'activity.justNow',
    );
  });
});

describe('entry sentences', () => {
  it('calls the reader "you"', () => {
    expect(personLabel(t, 'Ana', true)).toBe('activity.you');
    expect(personLabel(t, 'Ana', false)).toBe('Ana');
  });

  it('says who logged it and when', () => {
    expect(logMetaLabel(t, { name: 'Ana', isMine: false, time: '14:32' })).toBe(
      'activity.loggedMeta({"name":"Ana","time":"14:32"})',
    );
  });

  it('says who a turn was handed to', () => {
    expect(passMetaLabel(t, { name: 'Ana', isMine: false, toName: 'Luis', time: '14:32' })).toBe(
      'activity.passedMeta({"name":"Ana","to":"Luis","time":"14:32"})',
    );
  });

  it('still describes a pass whose receiver cannot be named', () => {
    expect(passMetaLabel(t, { name: 'Ana', isMine: false, toName: null, time: '14:32' })).toBe(
      'activity.passedMetaNobody({"name":"Ana","time":"14:32"})',
    );
  });

  it('labels a log that came from somewhere other than a tap', () => {
    expect(sourceLabel(t, 'app')).toBeNull();
    expect(sourceLabel(t, 'qr')).toBe('activity.sourceQr');
    expect(sourceLabel(t, 'link')).toBe('activity.sourceLink');
    expect(sourceLabel(t, 'widget')).toBe('activity.sourceWidget');
  });

  it('says plainly when nobody has said thanks', () => {
    expect(kudosCountLabel(t, 0)).toBe('activity.kudosNone');
    expect(kudosCountLabel(t, 2)).toBe('activity.kudosCount({"count":2})');
  });
});

describe('date headings', () => {
  const today = parseLocalDate('2026-09-20');

  it('names today and yesterday rather than dating them', () => {
    expect(dayHeadingLabel(t, today, today)).toBe('common.today');
    expect(dayHeadingLabel(t, parseLocalDate('2026-09-19'), today)).toBe('common.yesterday');
  });

  it('dates anything older, with its weekday', () => {
    expect(dayHeadingLabel(t, parseLocalDate('2026-09-18'), today)).toBe(
      'common.dayMonth({"weekday":"chores.weekdayShort.fri","day":18,"month":"common.monthShort.sep"})',
    );
  });

  it('builds the short form a chart tick uses', () => {
    expect(shortDateLabel(t, parseLocalDate('2026-01-05'))).toBe(
      'common.dayShort({"day":5,"month":"common.monthShort.jan"})',
    );
  });

  it('never dates the future as yesterday', () => {
    expect(longDateLabel(t, parseLocalDate('2026-09-21'))).toContain('common.dayMonth');
    expect(dayHeadingLabel(t, parseLocalDate('2026-09-21'), today)).toContain('common.dayMonth');
  });
});

describe('chart summaries', () => {
  it('states the balance score and its band in words', () => {
    expect(balanceSummary(t, 84, 'slightly_tilted')).toBe(
      'stats.balanceSummary({"score":84,"label":"stats.balanceTilted"})',
    );
  });

  it('says plainly when there is not enough to judge', () => {
    expect(balanceSummary(t, null, null)).toBe('stats.balanceUnknown. stats.balanceUnknownBody');
  });

  it('spells every share out, so the donut is not the only way to read it', () => {
    const summary = shareSummary(t, [
      { name: 'Ana', percent: 75 },
      { name: 'Luis', percent: 25 },
    ]);
    expect(summary.startsWith('stats.shareSummary(')).toBe(true);
    // Both people, both numbers, inside the one sentence.
    expect(summary).toContain('Ana');
    expect(summary).toContain('75');
    expect(summary).toContain('Luis');
    expect(summary).toContain('25');
  });

  it('states the total and the busiest day of a series', () => {
    const summary = seriesSummary(t, {
      total: 24,
      from: parseLocalDate('2026-08-22'),
      to: parseLocalDate('2026-09-20'),
      peak: { bucketStart: '2026-09-14', total: 6 },
    });
    expect(summary).toContain('"total":24');
    expect(summary).toContain('"peak":6');
  });

  it('says a period with nothing in it is empty rather than reading out zeroes', () => {
    expect(
      seriesSummary(t, {
        total: 0,
        from: parseLocalDate('2026-08-22'),
        to: parseLocalDate('2026-09-20'),
        peak: null,
      }),
    ).toBe('stats.chartEmpty');
    expect(shareSummary(t, [])).toBe('stats.chartEmpty');
  });
});
