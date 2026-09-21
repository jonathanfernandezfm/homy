import type { ChoreInput, LocalDate, LogSource, ReactionEmoji } from '@homy/domain';
import {
  addDays,
  currentStreak,
  diffDays,
  isDomainError,
  REACTION_EMOJIS,
  toLocalDate,
} from '@homy/domain';
import { and, eq, isNotNull, isNull, lt, sql } from 'drizzle-orm';
import type { ChoreRecord } from '../chores/application/ports.js';
import type { FakeClock } from '../platform/clock.js';
import {
  choreLog,
  chore as choreTable,
  pointsEntry,
  reaction,
  task,
} from '../platform/db/schema.js';
import type { Database } from '../platform/db/types.js';
import type { AppDeps } from '../platform/deps.js';
import { createCaller } from '../router.js';
import type { SeedUsers } from './auth-users.js';
import type { ChorePlan, MemberIds, PersonKey } from './demo-plan.js';
import {
  DEFAULT_VOLUNTEERS,
  DEMO_CATALOG_KEYS,
  DEMO_CHORE_PLANS,
  DEMO_PEOPLE,
  PASS_CHORE_KEY,
  PASS_DAYS_AGO,
  QUICK_CHORE_KEY,
  STREAK_CHORE_KEY,
  STREAK_SCRIPT,
  UNDO_DAYS_AGO,
} from './demo-plan.js';
import { DEMO_HOUSEHOLD_NAME, findDemoHousehold, resetDemoData } from './demo-store.js';
import { createSeedRandom } from './random.js';

export const DEMO_TIMEZONE = 'Europe/Madrid';

/** Eight weeks: long enough for a monthly chore to come round twice. */
const HISTORY_DAYS = 56;
/** The window the stats screen opens on by default. */
const STATS_WINDOW_DAYS = 30;
/** Fixed, so the same demo comes out of every run. */
const RANDOM_SEED = 0x686f_6d79;
/** How often the assignee, rather than somebody helping out, does the chore. */
const ASSIGNEE_LIKELIHOOD = 0.6;
/** How often a log gets kudos from somebody else. */
const KUDOS_LIKELIHOOD = 0.14;
const EARLIEST_LOG_HOUR_UTC = 7;
const LOG_HOURS_SPAN = 13;
const MINUTES_PER_HOUR = 60;
const STREAK_SCAN_LIMIT = 20;

const LOG_SOURCES: readonly (readonly [LogSource, number])[] = [
  ['app', 7],
  ['qr', 2],
  ['link', 1],
  ['widget', 1],
];

export interface SeedPerson {
  readonly key: PersonKey;
  readonly name: string;
  readonly email: string;
  readonly locale: string;
  readonly userId: string;
  readonly memberId: string;
}

export interface SeedStreak {
  readonly choreId: string;
  readonly choreName: string;
  readonly memberId: string;
  readonly length: number;
}

export interface SeedReport {
  readonly householdId: string;
  readonly householdName: string;
  readonly inviteCode: string;
  readonly timezone: string;
  readonly people: readonly SeedPerson[];
  /** First and last local day of the generated history. */
  readonly from: LocalDate;
  readonly to: LocalDate;
  /** Start of the 30 day window the stats screen opens on. */
  readonly statsFrom: LocalDate;
  readonly choreCount: number;
  readonly logCount: number;
  readonly undoneCount: number;
  readonly passCount: number;
  readonly reactionCount: number;
  readonly openTaskCount: number;
  readonly overdueCount: number;
  readonly streak: SeedStreak | null;
}

export interface SeedDemoOptions {
  readonly db: Database;
  readonly deps: AppDeps;
  /** The very clock `deps.clock` reads: the script travels through time on it. */
  readonly clock: FakeClock;
  readonly users: SeedUsers;
  readonly password: string;
  /** The instant the eight weeks of history end on. */
  readonly now: Date;
  /** Deletes an existing demo first; without it an existing one is refused. */
  readonly reset?: boolean;
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

type Callers = Readonly<Record<PersonKey, ReturnType<typeof createCaller>>>;

/**
 * Builds a demo household by driving the real use-cases through the real
 * router, one day at a time, on a clock the script winds forward itself.
 *
 * Nothing here writes a `chore_log`, a `task` or a `points_entry` by hand: the
 * whole point of the fixture is that its ledger, its rotation and its streaks
 * are the ones the API would actually produce.
 */
export async function seedDemoHousehold(options: SeedDemoOptions): Promise<SeedReport> {
  const { db, deps, clock, now } = options;

  const existing = await findDemoHousehold(db);
  if (existing !== null && options.reset !== true) {
    throw new Error(
      `A demo household named "${DEMO_HOUSEHOLD_NAME}" already exists. Pass --reset to replace it.`,
    );
  }
  if (options.reset === true) await resetDemoData(db);

  const random = createSeedRandom(RANDOM_SEED);
  const today = toLocalDate(now, DEMO_TIMEZONE);
  const start = addDays(today, -(HISTORY_DAYS - 1));

  /** An instant on a local day, never later than "now" on the final day. */
  const instantOn = (date: LocalDate, hourUtc: number, minute: number): Date => {
    const at = new Date(`${date}T${pad(hourUtc)}:${pad(minute)}:00.000Z`);
    return at.getTime() > now.getTime() ? now : at;
  };
  const sometimeOn = (date: LocalDate): Date =>
    instantOn(
      date,
      EARLIEST_LOG_HOUR_UTC + random.int(LOG_HOURS_SPAN),
      random.int(MINUTES_PER_HOUR),
    );

  // ---------------------------------------------------------------- people
  const userIds: Partial<Record<PersonKey, string>> = {};
  for (const person of DEMO_PEOPLE) {
    const created = await options.users.create({
      name: person.name,
      email: person.email,
      password: options.password,
    });
    userIds[person.key] = created.id;
  }
  const userIdOf = (key: PersonKey): string => {
    const id = userIds[key];
    if (id === undefined) throw new Error(`The demo user ${key} was not created`);
    return id;
  };

  const callers = Object.fromEntries(
    DEMO_PEOPLE.map((person) => [
      person.key,
      createCaller({ deps, userId: userIdOf(person.key), clientIp: null }),
    ]),
  ) as Callers;

  clock.set(instantOn(start, 8, 0));
  for (const person of DEMO_PEOPLE) {
    await callers[person.key].me.update({
      locale: person.locale,
      avatarKey: person.avatarKey,
      avatarColor: person.avatarColor,
    });
  }

  // ------------------------------------------------------------- household
  const created = await callers.ana.households.create({
    name: DEMO_HOUSEHOLD_NAME,
    timezone: DEMO_TIMEZONE,
    catalogKeys: [...DEMO_CATALOG_KEYS],
  });
  const householdId = created.household.id;
  const inviteCode = created.household.inviteCode;

  const memberIds: Partial<Record<PersonKey, string>> = { ana: created.member.id };
  for (const person of [DEMO_PEOPLE[1], DEMO_PEOPLE[2]]) {
    clock.set(instantOn(start, 8, person.key === 'luis' ? 10 : 20));
    const joined = await callers[person.key].households.join({ code: inviteCode });
    memberIds[person.key] = joined.member.id;
  }
  const ids: MemberIds = {
    ana: memberIds.ana ?? '',
    luis: memberIds.luis ?? '',
    mia: memberIds.mia ?? '',
  };
  const personByMember = new Map<string, PersonKey>(
    DEMO_PEOPLE.map((person) => [ids[person.key], person.key]),
  );

  // ---------------------------------------------------------------- chores
  clock.set(instantOn(start, 9, 0));
  const chores = new Map<string, ChoreRecord>();
  const seeded = await callers.ana.chores.list({ householdId });
  for (const view of seeded) {
    if (view.chore.catalogKey !== null) chores.set(view.chore.catalogKey, view.chore);
  }

  for (const plan of DEMO_CHORE_PLANS) {
    const custom = plan.custom;
    if (custom === undefined) continue;
    const input: ChoreInput & { householdId: string } = {
      householdId,
      name: custom.name,
      iconKey: custom.iconKey,
      area: custom.area,
      points: custom.points,
      recurrence: plan.recurrence,
      assignment: plan.assignment(ids),
      reminderTime: plan.reminderTime ?? null,
    };
    const madeChore = await callers.ana.chores.create(input);
    chores.set(plan.key, madeChore.chore);
  }

  for (const plan of DEMO_CHORE_PLANS) {
    if (plan.custom !== undefined) continue;
    const current = chores.get(plan.key);
    if (current === undefined) continue;
    const updated = await callers.ana.chores.update({
      householdId,
      choreId: current.id,
      name: current.name,
      iconKey: current.iconKey,
      area: current.area,
      points: current.points,
      recurrence: plan.recurrence,
      assignment: plan.assignment(ids),
      reminderTime: plan.reminderTime ?? null,
    });
    chores.set(plan.key, updated.chore);
  }

  for (const plan of DEMO_CHORE_PLANS) {
    if (plan.favorite !== true) continue;
    const current = chores.get(plan.key);
    if (current === undefined) continue;
    await callers.ana.chores.setFavorite({
      householdId,
      choreId: current.id,
      isFavorite: true,
    });
  }

  const choreOf = (key: string): ChoreRecord => {
    const found = chores.get(key);
    if (found === undefined) throw new Error(`The demo chore ${key} was not created`);
    return found;
  };

  // --------------------------------------------------------------- history
  const logAs = async (who: PersonKey, choreId: string, at: Date) => {
    clock.set(at);
    return callers[who].tracking.log({ choreId, source: random.weighted(LOG_SOURCES) });
  };

  const cheerOn = async (logId: string, author: PersonKey): Promise<boolean> => {
    if (!random.chance(KUDOS_LIKELIHOOD)) return false;
    const others = DEMO_PEOPLE.filter((person) => person.key !== author);
    const fan = others[random.int(others.length)];
    if (fan === undefined) return false;
    const emoji = REACTION_EMOJIS[random.int(REACTION_EMOJIS.length)] as ReactionEmoji;
    await callers[fan.key].activity.react({ logId, emoji });
    return true;
  };

  const helperFor = (excluded: PersonKey | null, plan: ChorePlan): PersonKey => {
    const pool = (plan.volunteers ?? DEFAULT_VOLUNTEERS).filter(([key]) => key !== excluded);
    return pool.length === 0 ? 'ana' : random.weighted(pool);
  };

  const actorFor = (plan: ChorePlan, assigneeId: string | null): PersonKey => {
    const assignee = assigneeId === null ? undefined : personByMember.get(assigneeId);
    if (assignee === undefined) return helperFor(null, plan);
    return random.chance(ASSIGNEE_LIKELIHOOD) ? assignee : helperFor(assignee, plan);
  };

  const tryPass = async (date: LocalDate): Promise<boolean> => {
    const passChore = choreOf(PASS_CHORE_KEY);
    clock.set(instantOn(date, 8, 30));
    const open = await deps.repos.tasks.findOpenByChore(passChore.id);
    if (open === null || open.assigneeId === null || open.passedFromId !== null) return false;
    const who = personByMember.get(open.assigneeId);
    if (who === undefined) return false;
    const balance = await deps.repos.points.balanceOf(open.assigneeId);
    if (balance < 2 * passChore.points) return false;
    try {
      await callers[who].tasks.pass({ taskId: open.id });
      return true;
    } catch (error) {
      // A pass can legitimately be refused — nobody to hand it to, say. The
      // demo simply has one fewer pass in it; anything else is a real failure.
      if (isDomainError(error)) return false;
      throw error;
    }
  };

  const scriptedUndo = async (date: LocalDate): Promise<void> => {
    const quick = choreOf(QUICK_CHORE_KEY);
    const logged = await logAs('luis', quick.id, instantOn(date, 20, 10));
    if (logged.duplicate) return;
    try {
      await callers.luis.tracking.undo({ logId: logged.log.id });
    } catch (error) {
      if (!isDomainError(error)) throw error;
    }
  };

  const streakScript = new Map(STREAK_SCRIPT.map(([daysAgo, who]) => [daysAgo, who]));
  const lastScriptedStreakDay = Math.max(...STREAK_SCRIPT.map(([daysAgo]) => daysAgo));

  for (let dayIndex = 0; dayIndex < HISTORY_DAYS; dayIndex += 1) {
    const date = addDays(start, dayIndex);
    const daysAgo = diffDays(date, today);

    if (PASS_DAYS_AGO.includes(daysAgo)) await tryPass(date);
    if (UNDO_DAYS_AGO.includes(daysAgo)) await scriptedUndo(date);

    const openTasks = await deps.repos.tasks.listOpen(householdId);
    const openByChore = new Map(openTasks.map((entry) => [entry.choreId, entry]));

    for (const plan of DEMO_CHORE_PLANS) {
      const current = chores.get(plan.key);
      if (current === undefined) continue;

      // The streak chore's tail is scripted so the demo always shows a run.
      if (plan.key === STREAK_CHORE_KEY && daysAgo <= lastScriptedStreakDay) {
        const who = streakScript.get(daysAgo);
        if (who === undefined) continue;
        const logged = await logAs(who, current.id, sometimeOn(date));
        if (!logged.duplicate) await cheerOn(logged.log.id, who);
        continue;
      }

      if (plan.recurrence === null) {
        if (!random.chance(plan.diligence)) continue;
        const who = helperFor(null, plan);
        const logged = await logAs(who, current.id, sometimeOn(date));
        if (!logged.duplicate) await cheerOn(logged.log.id, who);
        continue;
      }

      const open = openByChore.get(current.id);
      if (open === undefined || open.dueOn > date) continue;
      if (plan.neglectedForDays !== undefined && daysAgo < plan.neglectedForDays) continue;
      if (!random.chance(plan.diligence)) continue;

      const who = actorFor(plan, open.assigneeId);
      const logged = await logAs(who, current.id, sometimeOn(date));
      if (!logged.duplicate) await cheerOn(logged.log.id, who);
    }
  }

  clock.set(now);
  return report({
    db,
    deps,
    householdId,
    inviteCode,
    ids,
    userIds: { ana: userIdOf('ana'), luis: userIdOf('luis'), mia: userIdOf('mia') },
    today,
    start,
    streakChoreId: choreOf(STREAK_CHORE_KEY).id,
    streakChoreName: choreOf(STREAK_CHORE_KEY).name,
  });
}

interface ReportInput {
  readonly db: Database;
  readonly deps: AppDeps;
  readonly householdId: string;
  readonly inviteCode: string;
  readonly ids: MemberIds;
  readonly userIds: Readonly<Record<PersonKey, string>>;
  readonly today: LocalDate;
  readonly start: LocalDate;
  readonly streakChoreId: string;
  readonly streakChoreName: string;
}

/** Counted out of the database afterwards, so the numbers printed are the real ones. */
async function report(input: ReportInput): Promise<SeedReport> {
  const { db, householdId } = input;
  const [chores] = await db
    .select({ value: sql<number>`count(*)`.mapWith(Number) })
    .from(choreTable)
    .where(eq(choreTable.householdId, householdId));
  const [active] = await db
    .select({ value: sql<number>`count(*)`.mapWith(Number) })
    .from(choreLog)
    .where(and(eq(choreLog.householdId, householdId), isNull(choreLog.undoneAt)));
  const [undone] = await db
    .select({ value: sql<number>`count(*)`.mapWith(Number) })
    .from(choreLog)
    .where(and(eq(choreLog.householdId, householdId), isNotNull(choreLog.undoneAt)));
  const [passes] = await db
    .select({ value: sql<number>`count(*)`.mapWith(Number) })
    .from(pointsEntry)
    .where(and(eq(pointsEntry.householdId, householdId), eq(pointsEntry.reason, 'pass_spent')));
  const [kudos] = await db
    .select({ value: sql<number>`count(*)`.mapWith(Number) })
    .from(reaction)
    .innerJoin(choreLog, eq(choreLog.id, reaction.logId))
    .where(eq(choreLog.householdId, householdId));
  const [open] = await db
    .select({ value: sql<number>`count(*)`.mapWith(Number) })
    .from(task)
    .where(and(eq(task.householdId, householdId), eq(task.status, 'open')));
  const [overdue] = await db
    .select({ value: sql<number>`count(*)`.mapWith(Number) })
    .from(task)
    .where(
      and(eq(task.householdId, householdId), eq(task.status, 'open'), lt(task.dueOn, input.today)),
    );

  const recent = await input.deps.repos.logs.listRecentByChore(
    input.streakChoreId,
    STREAK_SCAN_LIMIT,
  );
  const streak = currentStreak(recent);

  return {
    householdId,
    householdName: DEMO_HOUSEHOLD_NAME,
    inviteCode: input.inviteCode,
    timezone: DEMO_TIMEZONE,
    people: DEMO_PEOPLE.map((person) => ({
      key: person.key,
      name: person.name,
      email: person.email,
      locale: person.locale,
      userId: input.userIds[person.key],
      memberId: input.ids[person.key],
    })),
    from: input.start,
    to: input.today,
    statsFrom: addDays(input.today, -(STATS_WINDOW_DAYS - 1)),
    choreCount: chores?.value ?? 0,
    logCount: active?.value ?? 0,
    undoneCount: undone?.value ?? 0,
    passCount: passes?.value ?? 0,
    reactionCount: kudos?.value ?? 0,
    openTaskCount: open?.value ?? 0,
    overdueCount: overdue?.value ?? 0,
    streak:
      streak === null
        ? null
        : {
            choreId: input.streakChoreId,
            choreName: input.streakChoreName,
            memberId: streak.memberId,
            length: streak.length,
          },
  };
}
