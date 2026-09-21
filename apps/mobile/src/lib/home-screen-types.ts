/**
 * The shapes the two halves of `home-screen.ts` agree on.
 *
 * They live apart from both for the same reason `push-types.ts` does: the web
 * half must not import the native one, because `react-native-android-widget`
 * and `expo-quick-actions` reach for native modules that a browser bundle has
 * no business carrying, and a shared type file is the only thing both can
 * import without dragging code across the platform line.
 */

/** Unsubscribes a listener. Safe to call twice. */
export type Unsubscribe = () => void;

/** One entry in the long-press menu (`features/homescreen/shortcut-items.ts`). */
export interface HomeScreenShortcut {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string | null;
  /** An Android mipmap name, generated from `assets/shortcuts/` at build time. */
  readonly icon: string;
  readonly params: { readonly href: string };
}

/**
 * The bag a chosen shortcut hands back. Kept `unknown` on purpose — it crossed
 * the operating-system boundary, so it is read by a pure resolver
 * (`resolveShortcutPath`) rather than trusted as a type.
 */
export type ChosenShortcut = unknown;
