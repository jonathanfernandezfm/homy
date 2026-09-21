import type { ReactElement } from 'react';
import { Image, type ImageSourcePropType } from 'react-native';

/**
 * Homy's mascots: a tabby and a calico, painted in gouache and shipped as
 * transparent PNGs under `assets/mascots/`. Until the painted set landed these
 * were hand-drawn SVG curves with `color`/`accent`/`bow` props; a painting
 * carries its own colours, so those props are gone and nothing else changed —
 * `pose`, `size` and `title` still mean exactly what they meant.
 *
 * Four poses cover every place the product needs one (spec §6):
 *
 * - `peeking`  — onboarding and headers; head and two paws over an edge.
 * - `sitting`  — sat upright, looking at you. The neutral one.
 * - `happy`    — sitting with the eyes closed, pleased with you: the success
 *                moment, and the only pose that is *about* the moment.
 * - `sleeping` — empty states; nothing is waiting, so neither is the cat.
 *
 * Every file is a 512 px square with the subject bottom-aligned and filling
 * its longest side (the curled-up `sleeping` art is wider than tall, so it
 * leaves air above), so a pose is drawn `size` × `size` and the
 * layout maths of every consumer is the same as it was under the old 100 × 100
 * viewBox. Consumers that hang the cat over an edge keep doing it with their
 * own negative offsets.
 */

export type MascotPose = 'peeking' | 'sitting' | 'happy' | 'sleeping';

export const MASCOT_POSES: readonly MascotPose[] = ['peeking', 'sitting', 'happy', 'sleeping'];

/** Which cat. `both` is the brand pair, for the moments that introduce Homy. */
export type MascotCat = 'tabby' | 'calico' | 'both';

export const MASCOT_CATS: readonly MascotCat[] = ['tabby', 'calico', 'both'];

export interface CatMascotProps {
  readonly pose?: MascotPose;
  /** Defaults to the tabby — the one cat every pose has art for. */
  readonly cat?: MascotCat;
  readonly size?: number;
  readonly title?: string;
}

/**
 * Pose × cat → file. Not every cell has its own painting yet, so some of them
 * repeat, and the repetition is the point: it is the whole record of what is
 * still missing (`docs/assets-needed.md`), and a caller can ask for any
 * combination without having to know which ones exist.
 *
 * What repeats, and why that file is the nearest thing:
 *
 * - `peeking` is painted for the tabby only. Asking for the calico or the pair
 *   gets the tabby, because a pose that leans over an edge is about the edge.
 * - The pair is painted once, sitting with the eyes closed (`both-sitting`), so
 *   it is the true `happy` pair and `sitting` borrows it: keeping *both* cats
 *   matters more in a brand moment than having their eyes open.
 * - `sleeping` is painted for the calico only, curled up; tabby and pair get it.
 */
const MASCOT_ART: Readonly<Record<MascotPose, Readonly<Record<MascotCat, ImageSourcePropType>>>> = {
  peeking: {
    tabby: require('../../../assets/mascots/tabby-peeking.png'),
    calico: require('../../../assets/mascots/tabby-peeking.png'),
    both: require('../../../assets/mascots/tabby-peeking.png'),
  },
  sitting: {
    tabby: require('../../../assets/mascots/tabby-sitting.png'),
    calico: require('../../../assets/mascots/calico-sitting.png'),
    both: require('../../../assets/mascots/both-sitting.png'),
  },
  happy: {
    tabby: require('../../../assets/mascots/tabby-sitting-content.png'),
    calico: require('../../../assets/mascots/calico-sitting-content.png'),
    both: require('../../../assets/mascots/both-sitting.png'),
  },
  sleeping: {
    tabby: require('../../../assets/mascots/calico-sleeping.png'),
    calico: require('../../../assets/mascots/calico-sleeping.png'),
    both: require('../../../assets/mascots/calico-sleeping.png'),
  },
};

export function CatMascot({
  pose = 'sitting',
  cat = 'tabby',
  size = 120,
  title,
}: CatMascotProps): ReactElement {
  // Decorative unless the caller gave it a name: most of them sit beside copy
  // that already says whatever the cat is there to say.
  const decorative = title === undefined;
  return (
    <Image
      source={MASCOT_ART[pose][cat]}
      style={{ width: size, height: size }}
      resizeMode="contain"
      accessible={!decorative}
      accessibilityRole={decorative ? undefined : 'image'}
      accessibilityLabel={title}
      accessibilityElementsHidden={decorative}
      importantForAccessibility={decorative ? 'no-hide-descendants' : 'yes'}
      // A painted cat inverted is not a cat.
      accessibilityIgnoresInvertColors
    />
  );
}
