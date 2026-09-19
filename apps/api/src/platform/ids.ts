import { v7 as uuidV7 } from 'uuid';

/**
 * Every row id comes from here. UUIDv7 keeps ids globally unique while staying
 * roughly time-ordered, which keeps the b-tree indexes on `createdAt`-ish
 * columns from fragmenting.
 */
export interface IdGenerator {
  next(): string;
}

export const uuidV7Ids: IdGenerator = {
  next: () => uuidV7(),
};

const FAKE_ID_DIGITS = 4;

/** Readable, ordered ids so a failing assertion names the row it means. */
export function createFakeIds(prefix: string): IdGenerator {
  let counter = 0;
  return {
    next: () => {
      counter += 1;
      return `${prefix}-${String(counter).padStart(FAKE_ID_DIGITS, '0')}`;
    },
  };
}
