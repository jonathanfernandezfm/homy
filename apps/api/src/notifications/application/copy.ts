/**
 * Every word Homy pushes, in the two languages the MVP speaks.
 *
 * The tone is the product's: warm, short, and never shaming (spec §1). A nudge
 * invites, it does not accuse; a reminder is patient, not overdue-red.
 */

export const NOTIFICATION_LOCALES = ['en', 'es'] as const;
export type NotificationLocale = (typeof NOTIFICATION_LOCALES)[number];

export const FALLBACK_LOCALE: NotificationLocale = 'en';

/** `es-ES`, `es_MX` and `es` are all Spanish; anything else reads English. */
export function resolveLocale(locale: string | null | undefined): NotificationLocale {
  const base = (locale ?? '').toLowerCase().split(/[-_]/)[0] ?? '';
  return NOTIFICATION_LOCALES.find((known) => known === base) ?? FALLBACK_LOCALE;
}

export interface CopyEntry {
  readonly title: string;
  readonly body: string;
}

/**
 * The copy keys a notification can use: one per kind, two for the reminder
 * (by tone) and two for a plan (one chore named, or several counted).
 */
export type CopyKey =
  | 'activity'
  | 'streak_nudge'
  | 'pass'
  | 'kudos'
  | 'reminder_due_today'
  | 'reminder_still_waiting'
  | 'plan_one'
  | 'plan_many';

const EN: Readonly<Record<CopyKey, CopyEntry>> = {
  activity: { title: 'Done: {chore}', body: '{actor} took care of it — +{points} points.' },
  streak_nudge: {
    title: '{actor} has done {chore} {streak} times in a row',
    body: 'Fancy taking the next one? Even one turn helps.',
  },
  pass: {
    title: '{chore} came your way',
    body: '{actor} passed it on and paid {cost} points for it.',
  },
  kudos: { title: '{actor} sent you kudos', body: '{emoji} for {chore}.' },
  reminder_due_today: { title: '{chore} is due today', body: 'Whenever suits you.' },
  reminder_still_waiting: {
    title: '{chore} is still waiting',
    body: 'No rush — it will be there when you have a moment.',
  },
  plan_one: {
    title: '{actor} planned {chore} for you today',
    body: 'It is waiting under Today, whenever suits you.',
  },
  plan_many: {
    title: '{actor} planned {count} chores for you today',
    body: 'They are waiting under Today, whenever suits you.',
  },
};

const ES: Readonly<Record<CopyKey, CopyEntry>> = {
  activity: { title: 'Hecho: {chore}', body: '{actor} se ha encargado — +{points} puntos.' },
  streak_nudge: {
    title: '{actor} lleva {streak} veces seguidas con {chore}',
    body: '¿Te animas con la próxima? Con un turno ya se nota.',
  },
  pass: {
    title: '{chore} pasa a ti',
    body: '{actor} te la ha pasado y ha pagado {cost} puntos por ello.',
  },
  kudos: { title: '{actor} te ha dado las gracias', body: '{emoji} por {chore}.' },
  reminder_due_today: { title: '{chore} toca hoy', body: 'Cuando te venga bien.' },
  reminder_still_waiting: {
    title: '{chore} sigue pendiente',
    body: 'Sin prisa: estará ahí cuando tengas un momento.',
  },
  plan_one: {
    title: '{actor} te ha apuntado {chore} para hoy',
    body: 'La tienes en Hoy, para cuando te venga bien.',
  },
  plan_many: {
    title: '{actor} te ha apuntado {count} tareas para hoy',
    body: 'Las tienes en Hoy, para cuando te venga bien.',
  },
};

const COPY: Readonly<Record<NotificationLocale, Readonly<Record<CopyKey, CopyEntry>>>> = {
  en: EN,
  es: ES,
};

/**
 * Catalog chores are stored as `chore.<key>` rather than as a name, so every
 * member reads the same household's chores in their own language (spec §3.1).
 * A chore somebody named themselves is their words, and stays untouched.
 */
const CATALOG_NAMES: Readonly<Record<NotificationLocale, Readonly<Record<string, string>>>> = {
  en: {
    'wash-dishes': 'Wash the dishes',
    'cook-dinner': 'Cook dinner',
    'clean-fridge': 'Clean the fridge',
    'wipe-table': 'Wipe the table',
    'take-out-trash': 'Take out the trash',
    'run-laundry': 'Run the laundry',
    'hang-laundry': 'Hang the laundry',
    'iron-clothes': 'Iron the clothes',
    'sweep-floors': 'Sweep the floors',
    'vacuum-floors': 'Vacuum the floors',
    'mop-floors': 'Mop the floors',
    'dust-surfaces': 'Dust the surfaces',
    'clean-windows': 'Clean the windows',
    'make-beds': 'Make the beds',
    'clean-toilet': 'Clean the toilet',
    'clean-shower': 'Clean the shower',
    'water-plants': 'Water the plants',
    'sort-recycling': 'Sort the recycling',
    'mow-lawn': 'Mow the lawn',
    'feed-pets': 'Feed the pets',
    'walk-dog': 'Walk the dog',
    'clean-litter-box': 'Clean the litter box',
    'buy-groceries': 'Buy the groceries',
    'collect-mail': 'Collect the mail',
  },
  es: {
    'wash-dishes': 'Lavar los platos',
    'cook-dinner': 'Preparar la cena',
    'clean-fridge': 'Limpiar la nevera',
    'wipe-table': 'Limpiar la mesa',
    'take-out-trash': 'Sacar la basura',
    'run-laundry': 'Poner la lavadora',
    'hang-laundry': 'Tender la ropa',
    'iron-clothes': 'Planchar la ropa',
    'sweep-floors': 'Barrer los suelos',
    'vacuum-floors': 'Pasar la aspiradora',
    'mop-floors': 'Fregar los suelos',
    'dust-surfaces': 'Quitar el polvo',
    'clean-windows': 'Limpiar las ventanas',
    'make-beds': 'Hacer las camas',
    'clean-toilet': 'Limpiar el inodoro',
    'clean-shower': 'Limpiar la ducha',
    'water-plants': 'Regar las plantas',
    'sort-recycling': 'Separar el reciclaje',
    'mow-lawn': 'Cortar el césped',
    'feed-pets': 'Dar de comer a las mascotas',
    'walk-dog': 'Pasear al perro',
    'clean-litter-box': 'Limpiar el arenero',
    'buy-groceries': 'Hacer la compra',
    'collect-mail': 'Recoger el correo',
  },
};

export function copyFor(locale: NotificationLocale, key: CopyKey): CopyEntry {
  return COPY[locale][key];
}

/** The translation of a catalog chore, or `null` when there is none to give. */
export function catalogNameIn(locale: NotificationLocale, catalogKey: string): string | null {
  return CATALOG_NAMES[locale][catalogKey] ?? CATALOG_NAMES[FALLBACK_LOCALE][catalogKey] ?? null;
}

/** `{name}` placeholders only; anything unnamed is left exactly as written. */
export function fill(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match);
}
