import type { AccessibilityRole, AccessibilityState } from 'react-native';

/**
 * Turns "this control is on / chosen / busy" into the props each platform
 * actually reads.
 *
 * React Native reads `accessibilityState`. React Native **Web** does not: since
 * 0.19 it maps only the `aria-*` props onto the DOM, so a row that passes
 * `accessibilityState={{ checked: true }}` and nothing else renders as a
 * `role="switch"` with no `aria-checked` at all — a switch a screen reader
 * cannot read the state of, which is how this module came to exist.
 *
 * Which attribute a selection becomes depends on the role, because ARIA has
 * three different words for the same idea and a reader announces the wrong one
 * as nothing:
 *
 * - `switch`, `checkbox`, `radio` → `aria-checked` ("on" / "off")
 * - `tab` → `aria-selected`
 * - everything else, meaning our toggle buttons → `aria-pressed`
 *
 * Pure and role-driven so every combination is enumerable in a test; the
 * components themselves only pass what they know.
 */

export interface ToggleState {
  /** For a switch, a checkbox or a radio: is it on? */
  readonly checked?: boolean;
  /** For a chip, a tile, a tab: is it the chosen one? */
  readonly selected?: boolean;
  readonly disabled?: boolean;
  /** The press was taken and is still being acted on. */
  readonly busy?: boolean;
}

export interface A11yStateProps {
  /** What a device reads. */
  readonly accessibilityState: AccessibilityState;
  readonly 'aria-checked'?: boolean;
  readonly 'aria-selected'?: boolean;
  readonly 'aria-pressed'?: boolean;
  readonly 'aria-disabled'?: boolean;
  readonly 'aria-busy'?: boolean;
}

/** Roles whose "on" is announced as checked rather than pressed or selected. */
const CHECKED_ROLES: readonly AccessibilityRole[] = ['switch', 'checkbox', 'radio'];

/** The attribute a *selection* becomes for a given role. */
function selectedAttribute(
  role: AccessibilityRole | undefined,
): 'aria-checked' | 'aria-selected' | 'aria-pressed' {
  if (role !== undefined && CHECKED_ROLES.includes(role)) return 'aria-checked';
  if (role === 'tab') return 'aria-selected';
  return 'aria-pressed';
}

export function a11yStateProps(
  role: AccessibilityRole | undefined,
  state: ToggleState,
): A11yStateProps {
  const props: Record<string, boolean> = {};

  // A control that says both is saying one thing twice: `checked` wins, since
  // only a switch-like role has it at all.
  if (state.checked !== undefined) props['aria-checked'] = state.checked;
  else if (state.selected !== undefined) props[selectedAttribute(role)] = state.selected;

  if (state.disabled !== undefined) props['aria-disabled'] = state.disabled;
  if (state.busy !== undefined) props['aria-busy'] = state.busy;

  return {
    accessibilityState: {
      checked: state.checked,
      selected: state.selected,
      disabled: state.disabled,
      busy: state.busy,
    },
    ...props,
  };
}
