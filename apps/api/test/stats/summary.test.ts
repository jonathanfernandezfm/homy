import type { ChoreInput } from '@hofy/domain';
import { describe, expect, it } from 'vitest';
import { seedHousehold } from '../households/fixtures.js';
import { callerFor, expectTrpcFailure } from '../support/caller.js';
import { makeUser } from '../support/factories.js';
import type { Harness } from '../support/harness.js';
import { useHarness } from '../support/harness.js';

const harness = useHarness();

const DISHES = {
  name: 'Wash the dishes',
  iconKey: 'dishes',
  area: 'kitchen',
  points: 10,
  recurrence: null,
  assignment: { mode: 'anyone' },
  reminderTime: null,
} satisfies ChoreInput;

/** Logs a chore at one exact instant, which is what every window test turns on. */
async function logAt(
  current: Harness,
  userId: string,
  choreId: string,
  instant: string,
): Promise<string> {
  current.clock.set(instant);
  const logged = await callerFor(current.deps, userId).tracking.log({ choreId, source: 'app' });
  return logged.log.id;
}

async function createChore(
  current: Harness,
  userId: string,
  householdId: string,
  overrides: Partial<ChoreInput> = {},
): Promise<string> {
  const created = await callerFor(current.deps, userId).chores.create({
    householdId,
    ...DISHES,
    ...overrides,
  });
  return created.chore.id;
}

describe('stats.summary — the household window', () => {
  it('keeps a Madrid log at 23:30 on the last day and drops 00:30 the next morning', async () => {
    const current = harness();
    const { household, owner } = await seedHousehold(current, { timezone: 'Europe/Madrid' });
    const choreId = await createChore(current, owner.user.id, household.id);

    // 23:30 on 2026-03-31 in Madrid (CEST, UTC+2) — still inside the range.
    await logAt(current, owner.user.id, choreId, '2026-03-31T21:30:00.000Z');
    // 00:30 on 2026-04-01 in Madrid — the same UTC day, a different local one.
    await logAt(current, owner.user.id, choreId, '2026-03-31T22:30:00.000Z');

    const summary = await callerFor(current.deps, owner.user.id).stats.summary({
      householdId: household.id,
      from: '2026-03-01',
      to: '2026-03-31',
    });

    expect(summary.totals.logCount).toBe(1);
    expect(summary.totals.points).toBe(10);
  });

  it('keeps a New York log at 23:30 on the last day and drops 00:30 the next morning', async () => {
    const current = harness();
    const { household, owner } = await seedHousehold(current, { timezone: 'America/New_York' });
    const choreId = await createChore(current, owner.user.id, household.id);

    // 23:30 on 2026-03-31 in New York (EDT, UTC-4) is already 2026-04-01 in UTC.
    await logAt(current, owner.user.id, choreId, '2026-04-01T03:30:00.000Z');
    // 00:30 on 2026-04-01 in New York.
    await logAt(current, owner.user.id, choreId, '2026-04-01T04:30:00.000Z');

    const summary = await callerFor(current.deps, owner.user.id).stats.summary({
      householdId: household.id,
      from: '2026-03-01',
      to: '2026-03-31',
    });

    expect(summary.totals.logCount).toBe(1);
  });

  it('credits a Madrid pass at 23:30 to that local day and one at 00:30 to the next', async () => {
    const current = harness();
    const { household, owner, members } = await seedHousehold(current, {
      timezone: 'Europe/Madrid',
      extraMembers: 1,
    });
    const other = members[0];
    if (other === undefined) throw new Error('expected a second member');
    const caller = callerFor(current.deps, owner.user.id);

    // Something to pay the two passes with: each costs twice the chore's points.
    const errandId = await createChore(current, owner.user.id, household.id, {
      name: 'Big shop',
      points: 50,
    });
    await logAt(current, owner.user.id, errandId, '2026-03-10T10:00:00.000Z');

    const passAt = async (name: string, instant: string): Promise<void> => {
      current.clock.set(instant);
      const created = await caller.chores.create({
        householdId: household.id,
        ...DISHES,
        name,
        recurrence: { kind: 'interval', everyDays: 1 },
        assignment: {
          mode: 'rotate',
          memberIds: [owner.member.id, other.member.id],
          period: 'occurrence',
        },
      });
      await caller.tasks.pass({ taskId: created.openTask?.id ?? '' });
    };

    // 23:30 on 2026-03-31 in Madrid (CEST, UTC+2) — still inside March.
    await passAt('Late dishes', '2026-03-31T21:30:00.000Z');
    // 00:30 on 2026-04-01 in Madrid — the same UTC day, a different local one.
    await passAt('Early dishes', '2026-03-31T22:30:00.000Z');

    const march = await caller.stats.summary({
      householdId: household.id,
      from: '2026-03-01',
      to: '2026-03-31',
    });
    const april = await caller.stats.summary({
      householdId: household.id,
      from: '2026-04-01',
      to: '2026-04-30',
    });

    expect(march.members[0]).toMatchObject({
      memberId: owner.member.id,
      passCredits: { count: 1, effort: 10 },
    });
    expect(april.members[0]).toMatchObject({
      memberId: owner.member.id,
      passCredits: { count: 1, effort: 10 },
    });
  });

  it('buckets around a Madrid spring-forward by the local day, not by a fixed offset', async () => {
    const current = harness();
    const { household, owner } = await seedHousehold(current, { timezone: 'Europe/Madrid' });
    const choreId = await createChore(current, owner.user.id, household.id);

    // 23:30 on 2026-03-28, still CET (UTC+1) — the clocks jump the next night.
    await logAt(current, owner.user.id, choreId, '2026-03-28T22:30:00.000Z');
    // 23:30 on 2026-03-29, now CEST (UTC+2).
    await logAt(current, owner.user.id, choreId, '2026-03-29T21:30:00.000Z');

    const summary = await callerFor(current.deps, owner.user.id).stats.summary({
      householdId: household.id,
      from: '2026-03-27',
      to: '2026-03-30',
    });

    expect(summary.period.bucket).toBe('day');
    expect(
      summary.series.map((bucket) => ({
        bucketStart: bucket.bucketStart,
        count: bucket.byMember.reduce((sum, entry) => sum + entry.count, 0),
      })),
    ).toEqual([
      { bucketStart: '2026-03-27', count: 0 },
      { bucketStart: '2026-03-28', count: 1 },
      { bucketStart: '2026-03-29', count: 1 },
      { bucketStart: '2026-03-30', count: 0 },
    ]);
  });

  it('buckets around a New York spring-forward by the local day', async () => {
    const current = harness();
    const { household, owner } = await seedHousehold(current, { timezone: 'America/New_York' });
    const choreId = await createChore(current, owner.user.id, household.id);

    // 23:30 on 2026-03-07, EST (UTC-5) — the clocks jump at 02:00 on the 8th.
    await logAt(current, owner.user.id, choreId, '2026-03-08T04:30:00.000Z');
    // 23:30 on 2026-03-08, now EDT (UTC-4).
    await logAt(current, owner.user.id, choreId, '2026-03-09T03:30:00.000Z');

    const summary = await callerFor(current.deps, owner.user.id).stats.summary({
      householdId: household.id,
      from: '2026-03-06',
      to: '2026-03-09',
    });

    expect(
      summary.series
        .filter((bucket) => bucket.byMember.length > 0)
        .map((bucket) => bucket.bucketStart),
    ).toEqual(['2026-03-07', '2026-03-08']);
    expect(summary.totals.activeDays).toBe(2);
  });
});

describe('stats.summary — members', () => {
  it('leaves an undone log out of every part of the summary', async () => {
    const current = harness();
    const { household, owner } = await seedHousehold(current);
    const choreId = await createChore(current, owner.user.id, household.id);
    const logId = await logAt(current, owner.user.id, choreId, '2026-05-04T10:00:00.000Z');
    await callerFor(current.deps, owner.user.id).tracking.undo({ logId });

    const summary = await callerFor(current.deps, owner.user.id).stats.summary({
      householdId: household.id,
      from: '2026-05-01',
      to: '2026-05-31',
    });

    expect(summary.totals).toEqual({ logCount: 0, points: 0, activeDays: 0 });
    expect(summary.byChore).toEqual([]);
    expect(summary.members).toMatchObject([{ memberId: owner.member.id, logCount: 0, points: 0 }]);
    expect(summary.series.every((bucket) => bucket.byMember.length === 0)).toBe(true);
  });

  it('credits a pass to the passer and keeps the rescuer’s bonus out of effort', async () => {
    const current = harness();
    const { household, owner, members } = await seedHousehold(current, { extraMembers: 1 });
    const other = members[0];
    if (other === undefined) throw new Error('expected a second member');
    const caller = callerFor(current.deps, owner.user.id);

    current.clock.set('2026-05-04T09:00:00.000Z');
    const errandId = await createChore(current, owner.user.id, household.id, {
      name: 'Big shop',
      points: 50,
    });
    await logAt(current, owner.user.id, errandId, '2026-05-04T09:10:00.000Z');

    current.clock.set('2026-05-04T09:20:00.000Z');
    const rotating = await caller.chores.create({
      householdId: household.id,
      ...DISHES,
      recurrence: { kind: 'interval', everyDays: 1 },
      assignment: {
        mode: 'rotate',
        memberIds: [owner.member.id, other.member.id],
        period: 'occurrence',
      },
    });
    await caller.tasks.pass({ taskId: rotating.openTask?.id ?? '' });
    await logAt(current, other.user.id, rotating.chore.id, '2026-05-04T09:40:00.000Z');

    const summary = await caller.stats.summary({
      householdId: household.id,
      from: '2026-05-01',
      to: '2026-05-31',
    });

    expect(summary.members).toMatchObject([
      {
        memberId: owner.member.id,
        logCount: 1,
        points: 50,
        passCredits: { count: 1, effort: 10 },
        effort: 60,
      },
      // 10 for the chore plus a 10 point rescue bonus, but only 10 of effort.
      {
        memberId: other.member.id,
        logCount: 1,
        points: 20,
        passCredits: { count: 0, effort: 0 },
        effort: 10,
      },
    ]);
  });

  it('keeps the pass credit after the completing log is undone', async () => {
    const current = harness();
    const { household, owner, members } = await seedHousehold(current, { extraMembers: 1 });
    const other = members[0];
    if (other === undefined) throw new Error('expected a second member');
    const caller = callerFor(current.deps, owner.user.id);

    const errandId = await createChore(current, owner.user.id, household.id, {
      name: 'Big shop',
      points: 50,
    });
    await logAt(current, owner.user.id, errandId, '2026-05-04T09:10:00.000Z');
    current.clock.set('2026-05-04T09:20:00.000Z');
    const rotating = await caller.chores.create({
      householdId: household.id,
      ...DISHES,
      recurrence: { kind: 'interval', everyDays: 1 },
      assignment: {
        mode: 'rotate',
        memberIds: [owner.member.id, other.member.id],
        period: 'occurrence',
      },
    });
    await caller.tasks.pass({ taskId: rotating.openTask?.id ?? '' });
    const logId = await logAt(
      current,
      other.user.id,
      rotating.chore.id,
      '2026-05-04T09:40:00.000Z',
    );
    await callerFor(current.deps, other.user.id).tracking.undo({ logId });

    const summary = await caller.stats.summary({
      householdId: household.id,
      from: '2026-05-01',
      to: '2026-05-31',
    });

    expect(summary.members[0]).toMatchObject({
      memberId: owner.member.id,
      passCredits: { count: 1, effort: 10 },
      effort: 60,
    });
    expect(summary.members[1]).toMatchObject({ memberId: other.member.id, logCount: 0, effort: 0 });
  });

  it('lists an active member who did nothing and a departed member who did', async () => {
    const current = harness();
    const { household, owner, members } = await seedHousehold(current, { extraMembers: 2 });
    const leaver = members[0];
    const quiet = members[1];
    if (leaver === undefined || quiet === undefined) throw new Error('expected two members');
    const choreId = await createChore(current, owner.user.id, household.id);
    await logAt(current, leaver.user.id, choreId, '2026-05-04T10:00:00.000Z');
    await logAt(current, owner.user.id, choreId, '2026-05-05T10:00:00.000Z');
    current.clock.set('2026-05-06T10:00:00.000Z');
    await callerFor(current.deps, leaver.user.id).households.leave({ householdId: household.id });

    const summary = await callerFor(current.deps, owner.user.id).stats.summary({
      householdId: household.id,
      from: '2026-05-01',
      to: '2026-05-31',
    });

    expect(summary.members).toMatchObject([
      { memberId: owner.member.id, active: true, logCount: 1, effort: 10 },
      { memberId: leaver.member.id, active: false, logCount: 1, effort: 10 },
      { memberId: quiet.member.id, active: true, logCount: 0, effort: 0 },
    ]);
    // Fairness weighs the people still here, so the departed member is not in it.
    expect(summary.fairness.shares.map((share) => share.memberId)).toEqual([
      owner.member.id,
      quiet.member.id,
    ]);
    expect(summary.fairness.balanceScore).toBe(0);
    expect(summary.fairness.label).toBe('out_of_balance');
    // Their history is still the household's history.
    expect(summary.byChore[0]?.byMember).toEqual(
      expect.arrayContaining([{ memberId: leaver.member.id, count: 1, points: 10 }]),
    );
  });

  it('answers a household that has done nothing with a well-formed empty summary', async () => {
    const current = harness();
    const { household, owner } = await seedHousehold(current, { extraMembers: 1 });

    const summary = await callerFor(current.deps, owner.user.id).stats.summary({
      householdId: household.id,
      from: '2026-05-01',
      to: '2026-05-07',
    });

    expect(summary.period).toEqual({ from: '2026-05-01', to: '2026-05-07', bucket: 'day' });
    expect(summary.totals).toEqual({ logCount: 0, points: 0, activeDays: 0 });
    expect(summary.byChore).toEqual([]);
    expect(summary.streaks).toEqual([]);
    expect(summary.fairness.balanceScore).toBeNull();
    expect(summary.fairness.label).toBeNull();
    expect(summary.members).toHaveLength(2);
    expect(summary.series).toHaveLength(7);
  });
});

describe('stats.summary — chores and series', () => {
  it('reports archived chores that were logged, busiest first', async () => {
    const current = harness();
    const { household, owner } = await seedHousehold(current);
    const caller = callerFor(current.deps, owner.user.id);
    const archivedId = await createChore(current, owner.user.id, household.id, {
      name: 'Old chore',
      points: 5,
    });
    const keptId = await createChore(current, owner.user.id, household.id, { name: 'Kept chore' });
    await logAt(current, owner.user.id, archivedId, '2026-05-04T10:00:00.000Z');
    await logAt(current, owner.user.id, archivedId, '2026-05-05T10:00:00.000Z');
    await logAt(current, owner.user.id, keptId, '2026-05-06T10:00:00.000Z');
    current.clock.set('2026-05-07T10:00:00.000Z');
    await caller.chores.archive({ householdId: household.id, choreId: archivedId });

    const summary = await caller.stats.summary({
      householdId: household.id,
      from: '2026-05-01',
      to: '2026-05-31',
    });

    expect(summary.byChore).toMatchObject([
      { choreId: archivedId, name: 'Old chore', iconKey: 'dishes', total: 2 },
      { choreId: keptId, name: 'Kept chore', total: 1 },
    ]);
  });

  it('switches from daily to weekly buckets between a 31 and a 32 day span', async () => {
    const current = harness();
    const { household, owner } = await seedHousehold(current);
    const caller = callerFor(current.deps, owner.user.id);

    const daily = await caller.stats.summary({
      householdId: household.id,
      from: '2026-01-01',
      to: '2026-01-31',
    });
    const weekly = await caller.stats.summary({
      householdId: household.id,
      from: '2026-01-01',
      to: '2026-02-01',
    });

    expect(daily.period.bucket).toBe('day');
    expect(daily.series).toHaveLength(31);
    expect(weekly.period.bucket).toBe('week');
    // ISO weeks, so the first bucket starts in the previous year.
    expect(weekly.series.map((bucket) => bucket.bucketStart)).toEqual([
      '2025-12-29',
      '2026-01-05',
      '2026-01-12',
      '2026-01-19',
      '2026-01-26',
    ]);
  });

  it('puts a log in the ISO week that straddles new year', async () => {
    const current = harness();
    const { household, owner } = await seedHousehold(current, { timezone: 'Europe/Madrid' });
    const choreId = await createChore(current, owner.user.id, household.id);
    // 2025-12-31 is a Wednesday: its ISO week starts on 2025-12-29.
    await logAt(current, owner.user.id, choreId, '2025-12-31T12:00:00.000Z');
    await logAt(current, owner.user.id, choreId, '2026-01-02T12:00:00.000Z');

    const summary = await callerFor(current.deps, owner.user.id).stats.summary({
      householdId: household.id,
      from: '2025-12-15',
      to: '2026-01-20',
    });

    expect(summary.period.bucket).toBe('week');
    const busy = summary.series.filter((bucket) => bucket.byMember.length > 0);
    expect(busy).toMatchObject([
      {
        bucketStart: '2025-12-29',
        byMember: [{ memberId: owner.member.id, count: 2, points: 20 }],
      },
    ]);
  });
});

describe('stats.summary — streaks', () => {
  it('reports runs of two or more, from outside the period too', async () => {
    const current = harness();
    const { household, owner, members } = await seedHousehold(current, { extraMembers: 1 });
    const other = members[0];
    if (other === undefined) throw new Error('expected a second member');
    const streaking = await createChore(current, owner.user.id, household.id, { name: 'Streaky' });
    const shared = await createChore(current, owner.user.id, household.id, { name: 'Shared' });

    await logAt(current, owner.user.id, streaking, '2026-01-10T10:00:00.000Z');
    await logAt(current, owner.user.id, streaking, '2026-01-11T10:00:00.000Z');
    await logAt(current, owner.user.id, streaking, '2026-01-12T10:00:00.000Z');
    await logAt(current, owner.user.id, shared, '2026-01-10T10:00:00.000Z');
    await logAt(current, other.user.id, shared, '2026-01-11T10:00:00.000Z');

    const summary = await callerFor(current.deps, owner.user.id).stats.summary({
      householdId: household.id,
      from: '2026-02-01',
      to: '2026-02-28',
    });

    expect(summary.streaks).toEqual([{ choreId: streaking, memberId: owner.member.id, length: 3 }]);
  });

  it('forgets the streak of an archived chore', async () => {
    const current = harness();
    const { household, owner } = await seedHousehold(current);
    const choreId = await createChore(current, owner.user.id, household.id);
    await logAt(current, owner.user.id, choreId, '2026-01-10T10:00:00.000Z');
    await logAt(current, owner.user.id, choreId, '2026-01-11T10:00:00.000Z');
    current.clock.set('2026-01-12T10:00:00.000Z');
    await callerFor(current.deps, owner.user.id).chores.archive({
      householdId: household.id,
      choreId,
    });

    const summary = await callerFor(current.deps, owner.user.id).stats.summary({
      householdId: household.id,
      from: '2026-01-01',
      to: '2026-01-31',
    });

    expect(summary.streaks).toEqual([]);
  });
});

describe('stats.summary — refusals and scoping', () => {
  it('refuses a period that runs backwards', async () => {
    const current = harness();
    const { household, owner } = await seedHousehold(current);

    await expectTrpcFailure(
      callerFor(current.deps, owner.user.id).stats.summary({
        householdId: household.id,
        from: '2026-05-02',
        to: '2026-05-01',
      }),
      'BAD_REQUEST',
      'invalid_period',
    );
  });

  it('refuses more than 366 days and accepts exactly 366', async () => {
    const current = harness();
    const { household, owner } = await seedHousehold(current);
    const caller = callerFor(current.deps, owner.user.id);

    await expectTrpcFailure(
      caller.stats.summary({ householdId: household.id, from: '2026-01-01', to: '2027-01-02' }),
      'BAD_REQUEST',
      'invalid_period',
    );
    const allowed = await caller.stats.summary({
      householdId: household.id,
      from: '2026-01-01',
      to: '2027-01-01',
    });
    expect(allowed.period.bucket).toBe('week');
  });

  it('refuses a year outside the calendar it reads, and keeps the last one it does', async () => {
    const current = harness();
    const { household, owner } = await seedHousehold(current);
    const caller = callerFor(current.deps, owner.user.id);

    // A valid local date whose series would otherwise step `addDays` off the
    // end of the calendar — a 500 any member could ask for.
    await expectTrpcFailure(
      caller.stats.summary({ householdId: household.id, from: '9999-12-01', to: '9999-12-31' }),
      'BAD_REQUEST',
      'invalid_period',
    );
    await expectTrpcFailure(
      caller.stats.summary({ householdId: household.id, from: '1999-12-01', to: '1999-12-31' }),
      'BAD_REQUEST',
      'invalid_period',
    );
    await expectTrpcFailure(
      caller.stats.summary({ householdId: household.id, from: '2101-01-01', to: '2101-01-31' }),
      'BAD_REQUEST',
      'invalid_period',
    );

    const allowed = await caller.stats.summary({
      householdId: household.id,
      from: '2100-12-01',
      to: '2100-12-31',
    });
    expect(allowed.series).toHaveLength(31);
    expect(allowed.series.at(-1)?.bucketStart).toBe('2100-12-31');
  });

  it('tells a stranger nothing at all', async () => {
    const current = harness();
    const { household } = await seedHousehold(current);
    const stranger = await makeUser(current.db, { name: 'Stranger' });

    await expectTrpcFailure(
      callerFor(current.deps, stranger.id).stats.summary({
        householdId: household.id,
        from: '2026-05-01',
        to: '2026-05-31',
      }),
      'FORBIDDEN',
      'not_a_member',
    );
  });

  it('never mixes another household’s work into a summary', async () => {
    const current = harness();
    const first = await seedHousehold(current, { name: 'Casa A' });
    const second = await seedHousehold(current, { name: 'Casa B' });
    const mine = await createChore(current, first.owner.user.id, first.household.id, {
      name: 'Mine',
    });
    const theirs = await createChore(current, second.owner.user.id, second.household.id, {
      name: 'Theirs',
      points: 30,
    });
    await logAt(current, first.owner.user.id, mine, '2026-05-04T10:00:00.000Z');
    await logAt(current, second.owner.user.id, theirs, '2026-05-04T11:00:00.000Z');
    await logAt(current, second.owner.user.id, theirs, '2026-05-05T11:00:00.000Z');

    const summary = await callerFor(current.deps, first.owner.user.id).stats.summary({
      householdId: first.household.id,
      from: '2026-05-01',
      to: '2026-05-31',
    });

    expect(summary.totals).toEqual({ logCount: 1, points: 10, activeDays: 1 });
    expect(summary.byChore.map((entry) => entry.choreId)).toEqual([mine]);
    expect(summary.members.map((entry) => entry.memberId)).toEqual([first.owner.member.id]);
    expect(summary.streaks).toEqual([]);
    // The series is drawn from its own query: it has to be scoped too, or the
    // chart shows the neighbours' work under this household's name.
    expect(
      summary.series
        .filter((bucket) => bucket.byMember.length > 0)
        .map((bucket) => ({ bucketStart: bucket.bucketStart, byMember: bucket.byMember })),
    ).toEqual([
      {
        bucketStart: '2026-05-04',
        byMember: [{ memberId: first.owner.member.id, count: 1, points: 10 }],
      },
    ]);
  });
});
