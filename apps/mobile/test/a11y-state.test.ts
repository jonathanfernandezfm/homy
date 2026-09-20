import { describe, expect, it } from 'vitest';
import { a11yStateProps } from '../src/ui/a11y-state';

/**
 * The mapping exists because the two platforms read different props, and the
 * web one silently reads nothing at all when it is missing: a `role="switch"`
 * with no `aria-checked` is announced as a switch whose state is unknown.
 */

describe('a11yStateProps', () => {
  it('announces a switch as checked, for a device and for the DOM', () => {
    expect(a11yStateProps('switch', { checked: true, disabled: false })).toEqual({
      accessibilityState: { checked: true, selected: undefined, disabled: false, busy: undefined },
      'aria-checked': true,
      'aria-disabled': false,
    });
  });

  it('keeps "off" explicit rather than dropping the attribute', () => {
    // `aria-checked` missing and `aria-checked="false"` are different answers:
    // the first says "this is not a switch", the second says "it is off".
    expect(a11yStateProps('switch', { checked: false })['aria-checked']).toBe(false);
  });

  it('announces a selected toggle button as pressed', () => {
    // A chip and a chore tile are buttons that stay down: `aria-pressed` is the
    // attribute for that, and `aria-selected` on a button means nothing.
    expect(a11yStateProps('button', { selected: true })).toEqual({
      accessibilityState: {
        checked: undefined,
        selected: true,
        disabled: undefined,
        busy: undefined,
      },
      'aria-pressed': true,
    });
  });

  it('announces a tab as selected', () => {
    expect(a11yStateProps('tab', { selected: false })['aria-selected']).toBe(false);
  });

  it('announces a radio and a checkbox as checked', () => {
    // The colour swatches in the profile screen are radios; ARIA has no
    // "pressed" for those.
    expect(a11yStateProps('radio', { selected: true })['aria-checked']).toBe(true);
    expect(a11yStateProps('checkbox', { selected: true })['aria-checked']).toBe(true);
    expect(a11yStateProps('radio', { selected: true })['aria-pressed']).toBeUndefined();
  });

  it('falls back to pressed when nobody named a role', () => {
    expect(a11yStateProps(undefined, { selected: true })['aria-pressed']).toBe(true);
  });

  it('says nothing about a state it was not given', () => {
    const props = a11yStateProps('button', { disabled: true });

    expect(props['aria-checked']).toBeUndefined();
    expect(props['aria-pressed']).toBeUndefined();
    expect(props['aria-selected']).toBeUndefined();
    expect(props['aria-busy']).toBeUndefined();
    expect(props['aria-disabled']).toBe(true);
  });

  it('carries busy through for a control that took the press', () => {
    expect(a11yStateProps('button', { busy: true })['aria-busy']).toBe(true);
  });

  it('never says both checked and pressed about one control', () => {
    const props = a11yStateProps('switch', { checked: true, selected: true });

    expect(props['aria-checked']).toBe(true);
    expect(props['aria-pressed']).toBeUndefined();
    expect(props['aria-selected']).toBeUndefined();
    // The device half still carries both, because that is what it was told.
    expect(props.accessibilityState).toEqual({
      checked: true,
      selected: true,
      disabled: undefined,
      busy: undefined,
    });
  });
});
