import { describe, expect, it } from 'vitest';
import { composeNotification } from '../../src/notifications/application/composer.js';
import type { Notification } from '../../src/notifications/application/ports.js';

const CATALOG_CHORE = { name: 'chore.wash-dishes', catalogKey: 'wash-dishes' };
const CUSTOM_CHORE = { name: 'Regar el bonsái de Paco', catalogKey: null };

const ACTIVITY: Notification = {
  kind: 'activity',
  householdId: 'household-1',
  choreId: 'chore-1',
  logId: 'log-1',
  chore: CATALOG_CHORE,
  actorName: 'Ana',
  points: 10,
};

describe('composeNotification', () => {
  it('writes the same event in each recipient’s own language', async () => {
    const english = composeNotification(ACTIVITY, 'en');
    const spanish = composeNotification(ACTIVITY, 'es');

    expect(english.title).toContain('Wash the dishes');
    expect(english.body).toContain('Ana');
    expect(spanish.title).toContain('Lavar los platos');
    expect(spanish.body).toContain('Ana');
    expect(english.title).not.toEqual(spanish.title);
  });

  it('passes a custom chore name through untouched, in every language', async () => {
    const notification = { ...ACTIVITY, chore: CUSTOM_CHORE };

    expect(composeNotification(notification, 'en').title).toContain('Regar el bonsái de Paco');
    expect(composeNotification(notification, 'es').title).toContain('Regar el bonsái de Paco');
  });

  it('falls back to English for a language it does not speak', async () => {
    expect(composeNotification(ACTIVITY, 'fr')).toEqual(composeNotification(ACTIVITY, 'en'));
    // `es-ES` is Spanish; only the base tag decides.
    expect(composeNotification(ACTIVITY, 'es-ES')).toEqual(composeNotification(ACTIVITY, 'es'));
  });

  it('carries what the app needs to deep-link from a tap', async () => {
    expect(composeNotification(ACTIVITY, 'en').data).toEqual({
      kind: 'activity',
      householdId: 'household-1',
      choreId: 'chore-1',
      logId: 'log-1',
    });

    const reminder = composeNotification(
      {
        kind: 'reminder',
        householdId: 'household-1',
        choreId: 'chore-1',
        taskId: 'task-1',
        chore: CATALOG_CHORE,
        tone: 'due_today',
      },
      'en',
    );
    expect(reminder.data).toEqual({
      kind: 'reminder',
      householdId: 'household-1',
      choreId: 'chore-1',
      taskId: 'task-1',
    });
  });

  it('says "due today" on the day and "still waiting" afterwards', async () => {
    const base = {
      kind: 'reminder',
      householdId: 'household-1',
      choreId: 'chore-1',
      taskId: 'task-1',
      chore: CATALOG_CHORE,
    } as const;

    const today = composeNotification({ ...base, tone: 'due_today' }, 'en');
    const later = composeNotification({ ...base, tone: 'still_waiting' }, 'en');

    expect(today.title).not.toEqual(later.title);
    expect(today.title.toLowerCase()).toContain('today');
    expect(later.title.toLowerCase()).toContain('waiting');
  });

  it('nudges a streak kindly, never counting anybody out', async () => {
    const nudge = composeNotification(
      {
        kind: 'streak_nudge',
        householdId: 'household-1',
        choreId: 'chore-1',
        logId: 'log-1',
        chore: CATALOG_CHORE,
        actorName: 'Ana',
        streakLength: 3,
      },
      'en',
    );

    expect(nudge.title).toContain('Ana');
    expect(nudge.title).toContain('3');
    expect(`${nudge.title} ${nudge.body}`.toLowerCase()).not.toMatch(
      /lazy|never|nobody else|you should/,
    );
  });

  it('writes a pass and a kudos in both languages', async () => {
    const pass = {
      kind: 'pass',
      householdId: 'household-1',
      choreId: 'chore-1',
      taskId: 'task-1',
      chore: CATALOG_CHORE,
      actorName: 'Ana',
      cost: 20,
    } as const;
    const kudos = {
      kind: 'kudos',
      householdId: 'household-1',
      choreId: 'chore-1',
      logId: 'log-1',
      chore: CATALOG_CHORE,
      actorName: 'Ana',
      emoji: '💚',
    } as const;

    expect(composeNotification(pass, 'es').body).toContain('20');
    expect(composeNotification(pass, 'en').title).toContain('Wash the dishes');
    expect(composeNotification(kudos, 'es').title).toContain('Ana');
    expect(composeNotification(kudos, 'en').body).toContain('💚');
  });
});
