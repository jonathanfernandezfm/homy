import { catalogChore, catalogNameKey } from '@homy/domain';
import type { ChoreSeeder, SeedChore } from '../../households/application/ports.js';
import { chore } from '../../platform/db/schema.js';
import type { Database } from '../../platform/db/types.js';

/**
 * Seeded chores store their i18n key (`chore.wash-dishes`) as the name, so the
 * same household reads its starter chores in each member's own language until
 * someone renames one.
 */
export function createChoreSeeder(db: Database): ChoreSeeder {
  return {
    async seedFromCatalog(chores: readonly SeedChore[]): Promise<number> {
      const values = chores.flatMap((seed) => {
        const template = catalogChore(seed.catalogKey);
        if (template === null) return [];
        return [
          {
            id: seed.id,
            householdId: seed.householdId,
            name: catalogNameKey(template.key),
            iconKey: template.iconKey,
            area: template.area,
            points: template.points,
            qrToken: seed.qrToken,
            assignment: { mode: 'anyone' } as const,
            catalogKey: template.key,
            sortOrder: seed.sortOrder,
          },
        ];
      });

      if (values.length === 0) return 0;
      await db.insert(chore).values(values);
      return values.length;
    },
  };
}
