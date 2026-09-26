import { ICON_KEYS, type IconKey } from '@homy/domain';
import {
  ArrowLeftIcon,
  ArrowUUpLeftIcon,
  BellSimpleIcon,
  CalendarPlusIcon,
  CameraIcon,
  CaretLeftIcon,
  CaretRightIcon,
  ChartDonutIcon,
  CheckIcon,
  ClockCountdownIcon,
  CopyIcon,
  GearIcon,
  HandHeartIcon,
  HouseIcon,
  type Icon,
  LeafIcon,
  PlusIcon,
  PrinterIcon,
  QrCodeIcon,
  ShareNetworkIcon,
  SignOutIcon,
  StarIcon,
  UsersThreeIcon,
  WarningIcon,
  XIcon,
} from 'phosphor-react-native';
import type { ImageSourcePropType } from 'react-native';

/**
 * `iconKey` → drawable. The domain owns the key space (`ICON_KEYS`); this file
 * owns what the key looks like, and nothing else in the app imports an icon
 * component directly.
 *
 * This is the file the painted set landed in. Spec §2 ("Icons") always meant
 * painted tiles rather than line art, and all 36 keys now have their gouache
 * PNG under `assets/chore-icons/`. The `vector` kind stays in the type for the
 * day the domain grows a key before its art exists: `IconTile` still knows how
 * to draw a Phosphor glyph, so that key is one `{ kind: 'vector', Glyph }` row
 * here rather than a hole in the wall.
 *
 * Painted art is full colour and carries no tint, so a key resolves to a tagged
 * shape rather than to a component: `IconTile` is the one reader, and it has to
 * *know* which of the two it got — a photograph wants more of the tile than a
 * glyph does, and it cannot be recoloured for the dark tint (`icon-tile.tsx`).
 */

/** One chore key's drawable: a painted file, or the vector still standing in. */
export type ChoreIcon =
  | { readonly kind: 'painted'; readonly source: ImageSourcePropType }
  | { readonly kind: 'vector'; readonly Glyph: Icon };

/**
 * Metro resolves an asset at build time from the literal string, so every path
 * below is spelled out — a computed `require(\`…/${key}.png\`)` bundles nothing.
 * The `require` is what types the result as an asset reference; the helper is
 * only here to keep the table one line per key.
 */
function painted(source: ImageSourcePropType): ChoreIcon {
  return { kind: 'painted', source };
}

const CHORE_ICONS: Readonly<Record<IconKey, ChoreIcon>> = {
  dishes: painted(require('../../../assets/chore-icons/dishes.png')),
  'cooking-pot': painted(require('../../../assets/chore-icons/cooking-pot.png')),
  fridge: painted(require('../../../assets/chore-icons/fridge.png')),
  table: painted(require('../../../assets/chore-icons/table.png')),
  trash: painted(require('../../../assets/chore-icons/trash.png')),
  'washing-machine': painted(require('../../../assets/chore-icons/washing-machine.png')),
  hanger: painted(require('../../../assets/chore-icons/hanger.png')),
  iron: painted(require('../../../assets/chore-icons/iron.png')),
  broom: painted(require('../../../assets/chore-icons/broom.png')),
  vacuum: painted(require('../../../assets/chore-icons/vacuum.png')),
  mop: painted(require('../../../assets/chore-icons/mop.png')),
  duster: painted(require('../../../assets/chore-icons/duster.png')),
  window: painted(require('../../../assets/chore-icons/window.png')),
  bed: painted(require('../../../assets/chore-icons/bed.png')),
  toilet: painted(require('../../../assets/chore-icons/toilet.png')),
  shower: painted(require('../../../assets/chore-icons/shower.png')),
  'watering-can': painted(require('../../../assets/chore-icons/watering-can.png')),
  recycling: painted(require('../../../assets/chore-icons/recycling.png')),
  lawn: painted(require('../../../assets/chore-icons/lawn.png')),
  'pet-bowl': painted(require('../../../assets/chore-icons/pet-bowl.png')),
  'dog-walk': painted(require('../../../assets/chore-icons/dog-walk.png')),
  'litter-box': painted(require('../../../assets/chore-icons/litter-box.png')),
  groceries: painted(require('../../../assets/chore-icons/groceries.png')),
  mailbox: painted(require('../../../assets/chore-icons/mailbox.png')),
  sparkle: painted(require('../../../assets/chore-icons/sparkle.png')),
  leaf: painted(require('../../../assets/chore-icons/leaf.png')),
  heart: painted(require('../../../assets/chore-icons/heart.png')),
  star: painted(require('../../../assets/chore-icons/star.png')),
  box: painted(require('../../../assets/chore-icons/box.png')),
  car: painted(require('../../../assets/chore-icons/car.png')),
  baby: painted(require('../../../assets/chore-icons/baby.png')),
  book: painted(require('../../../assets/chore-icons/book.png')),
  wrench: painted(require('../../../assets/chore-icons/wrench.png')),
  lightbulb: painted(require('../../../assets/chore-icons/lightbulb.png')),
  bottle: painted(require('../../../assets/chore-icons/bottle.png')),
  cat: painted(require('../../../assets/chore-icons/cat.png')),
};

/**
 * What a chore whose `iconKey` this build does not know about gets drawn as.
 * The painted `sparkle`, not a glyph: an unknown key is a chore from a newer
 * client, and it should look like the rest of the wall.
 */
export const FALLBACK_ICON: ChoreIcon = CHORE_ICONS.sparkle;

/** Never throws: a chore saved by a newer client still renders as *something*. */
export function iconFor(key: string): ChoreIcon {
  return CHORE_ICONS[key as IconKey] ?? FALLBACK_ICON;
}

/** Every chore icon, in the domain's order — the picker and the gallery. */
export const choreIconKeys: readonly IconKey[] = ICON_KEYS;

/**
 * Icons the interface itself uses. Kept apart from the chore registry because
 * these are chrome, not content: they stay vector now that the chore tiles are
 * painted, and `sprig` stays vector too — a tab bar and a back link want a
 * stroke that follows the text colour, which a painted file cannot do.
 */
export const uiIcons = {
  home: HouseIcon,
  activity: ClockCountdownIcon,
  scan: QrCodeIcon,
  stats: ChartDonutIcon,
  household: UsersThreeIcon,
  back: ArrowLeftIcon,
  close: XIcon,
  check: CheckIcon,
  add: PlusIcon,
  chevronRight: CaretRightIcon,
  chevronLeft: CaretLeftIcon,
  undo: ArrowUUpLeftIcon,
  /** The mark on a chore the house keeps on Home. */
  favorite: StarIcon,
  kudos: HandHeartIcon,
  /** Putting chores into today: "Plan your day". */
  plan: CalendarPlusIcon,
  bell: BellSimpleIcon,
  settings: GearIcon,
  camera: CameraIcon,
  copy: CopyIcon,
  share: ShareNetworkIcon,
  print: PrinterIcon,
  leave: SignOutIcon,
  warning: WarningIcon,
  sprig: LeafIcon,
} as const satisfies Readonly<Record<string, Icon>>;

export type UiIconName = keyof typeof uiIcons;
export type { Icon, IconKey };
