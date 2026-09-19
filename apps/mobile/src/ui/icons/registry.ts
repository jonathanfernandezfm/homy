import { ICON_KEYS, type IconKey } from '@homy/domain';
import {
  AppWindowIcon,
  ArrowLeftIcon,
  ArrowUUpLeftIcon,
  BabyIcon,
  BedIcon,
  BellSimpleIcon,
  BookIcon,
  BowlFoodIcon,
  BroomIcon,
  CameraIcon,
  CaretLeftIcon,
  CaretRightIcon,
  CarIcon,
  CatIcon,
  ChartDonutIcon,
  CheckIcon,
  ClockCountdownIcon,
  CoatHangerIcon,
  CookingPotIcon,
  CopyIcon,
  DogIcon,
  DropIcon,
  FeatherIcon,
  ForkKnifeIcon,
  GearIcon,
  HandHeartIcon,
  HeartIcon,
  HouseIcon,
  type Icon,
  JarIcon,
  LeafIcon,
  LightbulbIcon,
  MailboxIcon,
  PackageIcon,
  PaintBrushHouseholdIcon,
  PawPrintIcon,
  PlantIcon,
  PlusIcon,
  PrinterIcon,
  QrCodeIcon,
  RecycleIcon,
  ShareNetworkIcon,
  ShirtFoldedIcon,
  ShoppingCartIcon,
  ShowerIcon,
  SignOutIcon,
  SnowflakeIcon,
  SparkleIcon,
  StarIcon,
  TableIcon,
  ToiletIcon,
  TrashIcon,
  UsersThreeIcon,
  WarningIcon,
  WashingMachineIcon,
  WindIcon,
  WrenchIcon,
  XIcon,
} from 'phosphor-react-native';

/**
 * `iconKey` → drawable. The domain owns the key space (`ICON_KEYS`); this file
 * owns what the key looks like, and nothing else in the app imports an icon
 * component directly.
 *
 * The vector set is a **placeholder** (spec §2, "Icons"): the real product is
 * meant to ship painted tiles. Replacing one is meant to be a one-line change
 * here — swap the component for one that renders an `<Image>` — which is why
 * every consumer goes through `iconFor` and why the registry is keyed by the
 * domain's key rather than by a file name.
 */

const CHORE_ICONS: Readonly<Record<IconKey, Icon>> = {
  dishes: ForkKnifeIcon,
  'cooking-pot': CookingPotIcon,
  fridge: SnowflakeIcon,
  table: TableIcon,
  trash: TrashIcon,
  'washing-machine': WashingMachineIcon,
  hanger: CoatHangerIcon,
  iron: ShirtFoldedIcon,
  broom: BroomIcon,
  vacuum: WindIcon,
  mop: PaintBrushHouseholdIcon,
  duster: FeatherIcon,
  window: AppWindowIcon,
  bed: BedIcon,
  toilet: ToiletIcon,
  shower: ShowerIcon,
  'watering-can': DropIcon,
  recycling: RecycleIcon,
  lawn: PlantIcon,
  'pet-bowl': BowlFoodIcon,
  'dog-walk': DogIcon,
  'litter-box': PawPrintIcon,
  groceries: ShoppingCartIcon,
  mailbox: MailboxIcon,
  sparkle: SparkleIcon,
  leaf: LeafIcon,
  heart: HeartIcon,
  star: StarIcon,
  box: PackageIcon,
  car: CarIcon,
  baby: BabyIcon,
  book: BookIcon,
  wrench: WrenchIcon,
  lightbulb: LightbulbIcon,
  bottle: JarIcon,
  cat: CatIcon,
};

/** What a chore whose `iconKey` this build does not know about gets drawn as. */
export const FALLBACK_ICON: Icon = SparkleIcon;

/** Never throws: a chore saved by a newer client still renders as *something*. */
export function iconFor(key: string): Icon {
  return CHORE_ICONS[key as IconKey] ?? FALLBACK_ICON;
}

/** Every chore icon, in the domain's order — the picker and the gallery. */
export const choreIconKeys: readonly IconKey[] = ICON_KEYS;

/**
 * Icons the interface itself uses. Kept apart from the chore registry because
 * these are chrome, not content: they stay vector even once the chore tiles are
 * painted.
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
  kudos: HandHeartIcon,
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
