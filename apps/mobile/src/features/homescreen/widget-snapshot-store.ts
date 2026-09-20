import { readValue, writeValue } from '../../lib/storage';
import {
  parseWidgetSnapshot,
  serializeWidgetSnapshot,
  type WidgetSnapshot,
} from './widget-snapshot';

/**
 * The one place the widget's picture is written down and read back.
 *
 * Platform-neutral on purpose: `lib/storage.ts` is `AsyncStorage`, which is
 * `localStorage` in the browser and a small database on a device, and both
 * halves of the app write the same thing. Only the *drawing* is Android-only.
 */

export async function writeWidgetSnapshotToStore(snapshot: WidgetSnapshot): Promise<void> {
  await writeValue('widgetSnapshot', serializeWidgetSnapshot(snapshot));
}

export async function readWidgetSnapshotFromStore(): Promise<WidgetSnapshot | null> {
  return parseWidgetSnapshot(await readValue('widgetSnapshot'));
}
