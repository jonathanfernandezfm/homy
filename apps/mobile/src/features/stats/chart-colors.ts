import { memberAvatarColorFor, memberAvatarColors } from '../../design/tokens';

/**
 * One distinct colour per member, for one chart.
 *
 * Everywhere else in the app a member's colour is `memberAvatarColorFor(id)` —
 * a hash of their membership id onto the six cozy hues, so the same person is
 * the same colour on every screen without anything having to be stored. That is
 * the right trade for an avatar, where two people sharing a hue is a small
 * coincidence beside the initials written on it.
 *
 * It is the wrong trade for a stacked bar. Two adjacent segments of the same
 * colour are not a coincidence there, they are one segment, and no label can
 * repair a shape that has already merged. So a chart takes the hashed hue when
 * it is free and the next unused one when it is not: every member on the stats
 * screen gets a colour nobody else on that screen has, as long as the household
 * has six people or fewer.
 *
 * Beyond six the palette necessarily repeats, which is why every mark the charts
 * draw carries a name and a number beside it (spec §6: charts always pair colour
 * with labels). Nothing on that screen is readable by hue alone.
 *
 * The stats screen then uses *these* colours for its avatars too, so a face and
 * its bar always match within the picture they are part of.
 *
 * (The API does store a `user.avatarColor`, but it defaults to the same hue for
 * everybody until T12 ships the profile screen that lets somebody pick one, so
 * reading it today would paint a whole household one colour.)
 */

export type ChartColors = Readonly<Record<string, string>>;

export function assignChartColors(memberIds: readonly string[]): ChartColors {
  const taken = new Set<string>();
  const colors: Record<string, string> = {};

  // First pass: everybody who can keep their own hue keeps it, in list order,
  // so adding a member later never repaints the people already on the chart.
  for (const memberId of memberIds) {
    if (colors[memberId] !== undefined) continue;
    const preferred = memberAvatarColorFor(memberId);
    if (!taken.has(preferred)) {
      taken.add(preferred);
      colors[memberId] = preferred;
    }
  }

  // Second pass: everybody whose hue was already spoken for takes the first one
  // still free, and once the palette is exhausted falls back to their own.
  for (const memberId of memberIds) {
    if (colors[memberId] !== undefined) continue;
    const free = memberAvatarColors.find((color) => !taken.has(color));
    const chosen = free ?? memberAvatarColorFor(memberId);
    taken.add(chosen);
    colors[memberId] = chosen;
  }

  return colors;
}

/** The colour for one member, falling back to their own hue when unmapped. */
export function chartColorFor(colors: ChartColors, memberId: string): string {
  return colors[memberId] ?? memberAvatarColorFor(memberId);
}
