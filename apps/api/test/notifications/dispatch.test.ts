import type { ChoreInput } from '@homy/domain';
import { describe, expect, it } from 'vitest';
import { seedHousehold } from '../households/fixtures.js';
import { callerFor } from '../support/caller.js';
import { useHarness } from '../support/harness.js';

const harness = useHarness();

const MINUTE_MS = 60 * 1000;
/** Clear of the ±60 s duplicate guard, so repeated logs really are separate. */
const STEP_MS = 2 * MINUTE_MS;

const DISHES = {
  name: 'Wash the dishes',
  iconKey: 'dishes',
  area: 'kitchen',
  points: 10,
  recurrence: null,
  assignment: { mode: 'anyone' },
  reminderTime: null,
} satisfies ChoreInput;

const ERRAND = { ...DISHES, name: 'Big shop', points: 20 } satisfies ChoreInput;

/** Gives every member of the household a device, so notifications have somewhere to go. */
async function giveDevices(userIds: readonly string[]) {
  const { deps } = harness();
  for (const userId of userIds) {
    await callerFor(deps, userId).me.registerPushToken({
      token: `device-${userId}`,
      platform: 'android',
    });
  }
}

async function seedWithDevices(extraMembers: number) {
  const seeded = await seedHousehold(harness(), { extraMembers });
  await giveDevices([seeded.owner.user.id, ...seeded.members.map((member) => member.user.id)]);
  harness().push.clear();
  return seeded;
}

describe('activity notifications', () => {
  it('reaches the other members and never the person who did the chore', async () => {
    const { deps, push } = harness();
    const { household, owner, members } = await seedWithDevices(2);
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });

    await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });

    expect(
      push
        .ofKind('activity')
        .map((message) => message.token)
        .sort(),
    ).toEqual(members.map((member) => `device-${member.user.id}`).sort());
    expect(push.sent.map((message) => message.token)).not.toContain(`device-${owner.user.id}`);
  });

  it('says nothing to a member who switched activity off', async () => {
    const { deps, push } = harness();
    const { household, owner, members } = await seedWithDevices(2);
    const quiet = members[0];
    const loud = members[1];
    if (quiet === undefined || loud === undefined) throw new Error('expected two members');
    await callerFor(deps, quiet.user.id).notifications.setPrefs({
      householdId: household.id,
      notifyActivity: false,
    });
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });

    await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });

    expect(push.ofKind('activity').map((message) => message.token)).toEqual([
      `device-${loud.user.id}`,
    ]);
  });

  it('says nothing to somebody who left the household', async () => {
    const { deps, push } = harness();
    const { household, owner, members } = await seedWithDevices(2);
    const [gone, stayed] = members;
    if (gone === undefined || stayed === undefined) throw new Error('expected two members');
    await callerFor(deps, gone.user.id).households.leave({ householdId: household.id });
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });

    await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });

    expect(push.sent.map((message) => message.token)).toEqual([`device-${stayed.user.id}`]);
  });

  it('carries the ids the app needs to open the right screen', async () => {
    const { deps, push } = harness();
    const { household, owner } = await seedWithDevices(1);
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });

    const logged = await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });

    expect(push.sent[0]?.data).toEqual({
      kind: 'activity',
      householdId: household.id,
      choreId: chore.chore.id,
      logId: logged.log.id,
    });
  });

  it('says nothing at all when a log is undone', async () => {
    const { deps, push } = harness();
    const { household, owner } = await seedWithDevices(1);
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });
    const logged = await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });
    push.clear();

    await caller.tracking.undo({ logId: logged.log.id });

    expect(push.sent).toEqual([]);
  });
});

describe('streak nudges', () => {
  async function logTimes(userId: string, choreId: string, times: number) {
    const { deps, clock } = harness();
    for (let index = 0; index < times; index += 1) {
      await callerFor(deps, userId).tracking.log({ choreId, source: 'app' });
      clock.advance(STEP_MS);
    }
  }

  it('replaces the plain activity notification on every multiple of the threshold', async () => {
    const { deps, push } = harness();
    const { household, owner, members } = await seedWithDevices(1);
    const other = members[0];
    if (other === undefined) throw new Error('expected another member');
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });

    // Threshold is 3: the third and sixth log nudge, the ones between do not.
    await logTimes(owner.user.id, chore.chore.id, 2);
    push.clear();
    await logTimes(owner.user.id, chore.chore.id, 1);
    expect(push.sent.map((message) => message.data.kind)).toEqual(['streak_nudge']);
    expect(push.sent[0]?.token).toBe(`device-${other.user.id}`);

    push.clear();
    await logTimes(owner.user.id, chore.chore.id, 1);
    expect(push.sent.map((message) => message.data.kind)).toEqual(['activity']);

    push.clear();
    await logTimes(owner.user.id, chore.chore.id, 2);
    expect(push.sent.map((message) => message.data.kind)).toEqual(['activity', 'streak_nudge']);
  });

  it('falls back to the plain activity notification when fairness is off but activity stays on', async () => {
    const { deps, push } = harness();
    const { household, owner, members } = await seedWithDevices(1);
    const other = members[0];
    if (other === undefined) throw new Error('expected another member');
    await callerFor(deps, other.user.id).notifications.setPrefs({
      householdId: household.id,
      notifyFairness: false,
    });
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });

    await logTimes(owner.user.id, chore.chore.id, 2);
    push.clear();
    await logTimes(owner.user.id, chore.chore.id, 1);

    // The nudge is what this log was going to say; with fairness off it falls
    // back to the plain activity notification, since that switch is still on.
    expect(push.sent.map((message) => message.data.kind)).toEqual(['activity']);
    expect(push.sent[0]?.token).toBe(`device-${other.user.id}`);
  });

  it('sends nothing for a nudging log when both fairness and activity are off', async () => {
    const { deps, push } = harness();
    const { household, owner, members } = await seedWithDevices(1);
    const other = members[0];
    if (other === undefined) throw new Error('expected another member');
    await callerFor(deps, other.user.id).notifications.setPrefs({
      householdId: household.id,
      notifyFairness: false,
      notifyActivity: false,
    });
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });

    await logTimes(owner.user.id, chore.chore.id, 2);
    push.clear();
    await logTimes(owner.user.id, chore.chore.id, 1);

    expect(push.sent).toEqual([]);
  });

  it('sends each recipient exactly one notification, chosen by their own switches', async () => {
    const { deps, push } = harness();
    const { household, owner, members } = await seedWithDevices(2);
    const [nudged, activityOnly] = members;
    if (nudged === undefined || activityOnly === undefined) {
      throw new Error('expected two other members');
    }
    await callerFor(deps, activityOnly.user.id).notifications.setPrefs({
      householdId: household.id,
      notifyFairness: false,
    });
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });

    await logTimes(owner.user.id, chore.chore.id, 2);
    push.clear();
    await logTimes(owner.user.id, chore.chore.id, 1);

    expect(push.sent).toHaveLength(2);
    expect(push.sent.find((message) => message.token === `device-${nudged.user.id}`)).toMatchObject(
      { data: { kind: 'streak_nudge' } },
    );
    expect(
      push.sent.find((message) => message.token === `device-${activityOnly.user.id}`),
    ).toMatchObject({ data: { kind: 'activity' } });
  });

  it('never nudges a household of one', async () => {
    const { deps, push } = harness();
    const { household, owner } = await seedWithDevices(0);
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });

    await logTimes(owner.user.id, chore.chore.id, 6);

    expect(push.sent).toEqual([]);
  });
});

describe('pass notifications', () => {
  it('always reaches the member the task was handed to', async () => {
    const { deps, push, clock } = harness();
    const { household, owner, members } = await seedWithDevices(1);
    const other = members[0];
    if (other === undefined) throw new Error('expected another member');
    // The receiver has every switch off; a task landing on them is not optional.
    await callerFor(deps, other.user.id).notifications.setPrefs({
      householdId: household.id,
      notifyActivity: false,
      notifyReminders: false,
      notifyFairness: false,
      notifyKudos: false,
    });
    const caller = callerFor(deps, owner.user.id);
    const errand = await caller.chores.create({ householdId: household.id, ...ERRAND });
    await caller.tracking.log({ choreId: errand.chore.id, source: 'app' });
    clock.advance(STEP_MS);
    const sweep = await caller.chores.create({
      householdId: household.id,
      ...DISHES,
      name: 'Sweep',
      recurrence: { kind: 'interval', everyDays: 1 },
      assignment: {
        mode: 'rotate',
        memberIds: [owner.member.id, other.member.id],
        period: 'occurrence',
      },
    });
    push.clear();

    await caller.tasks.pass({ taskId: sweep.openTask?.id ?? '' });

    expect(push.sent).toHaveLength(1);
    expect(push.sent[0]).toMatchObject({
      token: `device-${other.user.id}`,
      data: { kind: 'pass', householdId: household.id, taskId: sweep.openTask?.id },
    });
    expect(push.sent[0]?.body).toContain('20');
  });
});

describe('plan notifications', () => {
  async function seedPlan() {
    const { deps } = harness();
    const seeded = await seedWithDevices(2);
    const [assignee, bystander] = seeded.members;
    if (assignee === undefined || bystander === undefined) throw new Error('expected two members');
    const planner = callerFor(deps, seeded.owner.user.id);
    const create = async (name: string) =>
      (await planner.chores.create({ householdId: seeded.household.id, ...DISHES, name })).chore.id;
    return { ...seeded, assignee, bystander, planner, create };
  }

  it('tells the assignee once about the whole plan, and nobody else', async () => {
    const { push } = harness();
    const { household, assignee, planner, create } = await seedPlan();
    const choreIds = [await create('Sweep'), await create('Mop'), await create('Dust')];

    await planner.tasks.planDay({
      householdId: household.id,
      assigneeId: assignee.member.id,
      choreIds,
    });

    expect(push.sent).toHaveLength(1);
    expect(push.sent[0]).toMatchObject({
      token: `device-${assignee.user.id}`,
      title: 'Owner planned 3 chores for you today',
      data: { kind: 'plan', householdId: household.id },
    });
  });

  it('names the chore when only one was planned', async () => {
    const { push } = harness();
    const { household, assignee, planner, create } = await seedPlan();

    await planner.tasks.planDay({
      householdId: household.id,
      assigneeId: assignee.member.id,
      choreIds: [await create('Feed Mochi')],
    });

    expect(push.sent).toHaveLength(1);
    expect(push.sent[0]?.title).toBe('Owner planned Feed Mochi for you today');
  });

  it('says nothing when somebody plans their own day', async () => {
    const { push } = harness();
    const { household, owner, planner, create } = await seedPlan();

    await planner.tasks.planDay({
      householdId: household.id,
      assigneeId: owner.member.id,
      choreIds: [await create('Sweep'), await create('Mop')],
    });

    expect(push.sent).toEqual([]);
  });

  it('reaches the assignee whatever their switches say', async () => {
    const { deps, push } = harness();
    const { household, assignee, planner, create } = await seedPlan();
    // Like a pass, chores landing on somebody are not optional news.
    await callerFor(deps, assignee.user.id).notifications.setPrefs({
      householdId: household.id,
      notifyActivity: false,
      notifyReminders: false,
      notifyFairness: false,
      notifyKudos: false,
    });

    await planner.tasks.planDay({
      householdId: household.id,
      assigneeId: assignee.member.id,
      choreIds: [await create('Sweep')],
    });

    expect(push.sent.map((message) => message.token)).toEqual([`device-${assignee.user.id}`]);
  });

  it('writes to the assignee in their own language, catalog names translated', async () => {
    const { deps, push } = harness();
    const { household, assignee, planner, create } = await seedPlan();
    await deps.repos.users.update(assignee.user.id, { locale: 'es' });
    await deps.repos.chores.seedFromCatalog([
      {
        id: 'chore-catalog',
        householdId: household.id,
        catalogKey: 'wash-dishes',
        qrToken: 'qr-catalog-token-000',
        sortOrder: 0,
      },
    ]);

    await planner.tasks.planDay({
      householdId: household.id,
      assigneeId: assignee.member.id,
      choreIds: ['chore-catalog'],
    });
    await planner.tasks.planDay({
      householdId: household.id,
      assigneeId: assignee.member.id,
      choreIds: [await create('Barrer'), await create('Fregar')],
    });

    expect(push.sent.map((message) => message.title)).toEqual([
      'Owner te ha apuntado Lavar los platos para hoy',
      'Owner te ha apuntado 2 tareas para hoy',
    ]);
  });
});

describe('kudos notifications', () => {
  async function seedLog() {
    const { deps } = harness();
    const seeded = await seedWithDevices(1);
    const other = seeded.members[0];
    if (other === undefined) throw new Error('expected another member');
    const caller = callerFor(deps, seeded.owner.user.id);
    const chore = await caller.chores.create({ householdId: seeded.household.id, ...DISHES });
    const logged = await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });
    harness().push.clear();
    return { ...seeded, other, log: logged.log };
  }

  it('reaches the author of the log that was cheered', async () => {
    const { deps, push } = harness();
    const { owner, other, log } = await seedLog();

    await callerFor(deps, other.user.id).activity.react({ logId: log.id, emoji: '💚' });

    expect(push.sent).toHaveLength(1);
    expect(push.sent[0]).toMatchObject({
      token: `device-${owner.user.id}`,
      data: { kind: 'kudos', logId: log.id },
    });
    expect(push.sent[0]?.body).toContain('💚');
  });

  it('does not congratulate somebody on their own log', async () => {
    const { deps, push } = harness();
    const { owner, log } = await seedLog();

    await callerFor(deps, owner.user.id).activity.react({ logId: log.id, emoji: '✨' });

    expect(push.sent).toEqual([]);
  });

  it('respects the kudos switch', async () => {
    const { deps, push } = harness();
    const { household, owner, other, log } = await seedLog();
    await callerFor(deps, owner.user.id).notifications.setPrefs({
      householdId: household.id,
      notifyKudos: false,
    });

    await callerFor(deps, other.user.id).activity.react({ logId: log.id, emoji: '🙌' });

    expect(push.sent).toEqual([]);
  });

  it('stays quiet when a reaction is only swapped for another emoji, or taken back', async () => {
    const { deps, push } = harness();
    const { other, log } = await seedLog();
    const caller = callerFor(deps, other.user.id);
    await caller.activity.react({ logId: log.id, emoji: '💚' });
    push.clear();

    await caller.activity.react({ logId: log.id, emoji: '🌿' });
    await caller.activity.react({ logId: log.id, emoji: null });

    expect(push.sent).toEqual([]);
  });
});

describe('language and chore names', () => {
  it('writes one event to each recipient in their own language', async () => {
    const { deps, push } = harness();
    const { household, owner, members } = await seedWithDevices(2);
    const [spanish, english] = members;
    if (spanish === undefined || english === undefined) throw new Error('expected two members');
    await deps.repos.users.update(spanish.user.id, { locale: 'es' });
    // A catalog chore stores its key, not a name, so both languages must resolve.
    await deps.repos.chores.seedFromCatalog([
      {
        id: 'chore-catalog',
        householdId: household.id,
        catalogKey: 'wash-dishes',
        qrToken: 'qr-catalog-token-000',
        sortOrder: 0,
      },
    ]);

    await callerFor(deps, owner.user.id).tracking.log({ choreId: 'chore-catalog', source: 'app' });

    const es = push.sent.find((message) => message.token === `device-${spanish.user.id}`);
    const en = push.sent.find((message) => message.token === `device-${english.user.id}`);
    expect(es?.title).toContain('Lavar los platos');
    expect(en?.title).toContain('Wash the dishes');
  });

  it('passes a chore somebody named themselves through untouched', async () => {
    const { deps, push } = harness();
    const { household, owner, members } = await seedWithDevices(1);
    const spanish = members[0];
    if (spanish === undefined) throw new Error('expected another member');
    await deps.repos.users.update(spanish.user.id, { locale: 'es' });
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({
      householdId: household.id,
      ...DISHES,
      name: 'Feed Mochi',
    });

    await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });

    expect(push.sent[0]?.title).toContain('Feed Mochi');
  });
});

describe('when the push service is down', () => {
  it('still logs the chore, and never shows the caller an error', async () => {
    const { deps, push } = harness();
    const { household, owner } = await seedWithDevices(1);
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });
    push.failWith(new Error('Expo is unreachable'));

    const logged = await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });

    expect(logged.pointsEarned).toBe(10);
    expect(await deps.repos.logs.findById(logged.log.id)).not.toBeNull();
    expect(await deps.repos.points.balanceOf(owner.member.id)).toBe(10);
  });
});

describe('devices', () => {
  it('sends to every device one member has registered', async () => {
    const { deps, push } = harness();
    const { household, owner, members } = await seedWithDevices(1);
    const other = members[0];
    if (other === undefined) throw new Error('expected another member');
    await callerFor(deps, other.user.id).me.registerPushToken({
      token: 'device-tablet',
      platform: 'ios',
    });
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });

    await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });

    expect(push.sent.map((message) => message.token).sort()).toEqual(
      [`device-${other.user.id}`, 'device-tablet'].sort(),
    );
  });

  it('sends nothing at all when nobody has a device', async () => {
    const { deps, push } = harness();
    const { household, owner } = await seedHousehold(harness(), { extraMembers: 1 });
    const caller = callerFor(deps, owner.user.id);
    const chore = await caller.chores.create({ householdId: household.id, ...DISHES });

    await caller.tracking.log({ choreId: chore.chore.id, source: 'app' });

    expect(push.sent).toEqual([]);
  });
});
