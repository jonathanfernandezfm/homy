import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { spacing } from '../../design/tokens';
import { Chip, type ChipTone } from '../atoms/chip';
import { Text } from '../atoms/text';

export interface ChipOption<T extends string | number> {
  readonly value: T;
  readonly label: string;
  /** Read out instead of the label when the label alone is too terse ("Mon"). */
  readonly accessibilityLabel?: string;
  readonly disabled?: boolean;
}

export interface OptionChipsProps<T extends string | number> {
  /** The question the chips answer: "Repeat", "Who does it", "Effort". */
  readonly label?: string;
  readonly caption?: string;
  readonly options: readonly ChipOption<T>[];
  /** One value for a single choice, a list for a multiple one. */
  readonly selected: T | readonly T[] | null;
  readonly onSelect: (value: T) => void;
  readonly tone?: ChipTone;
  readonly disabled?: boolean;
  /**
   * `wrap` — the default — lets the chips take their own widths and spill onto
   * a second line. `segmented` gives every option an equal share of one row,
   * for a closed set small enough to be read as a single control.
   */
  readonly layout?: 'wrap' | 'segmented';
  readonly testID?: string;
}

function isSelected<T extends string | number>(
  selected: OptionChipsProps<T>['selected'],
  value: T,
) {
  if (selected === null) return false;
  return Array.isArray(selected) ? selected.includes(value) : selected === value;
}

/**
 * A row of chips that answer one question — the editor's whole vocabulary for a
 * closed choice, whether it takes one answer (repeat kind, effort) or several
 * (weekdays, who is in the rotation).
 *
 * Both cases are one component on purpose: they look identical, they wrap
 * identically, and the only real difference is what `selected` is. A separate
 * `MultiOptionChips` would be the same file twice, drifting apart on padding.
 *
 * Nothing here decides anything. The caller owns the selection and receives a
 * value back, which is what keeps the "switching repeat kind must not lose the
 * other branch's answer" rule in `chore-form.ts` where it can be tested.
 */
export function OptionChips<T extends string | number>({
  label,
  caption,
  options,
  selected,
  onSelect,
  tone = 'sage',
  disabled = false,
  layout = 'wrap',
  testID,
}: OptionChipsProps<T>): ReactElement {
  const segmented = layout === 'segmented';

  return (
    <View style={styles.group} testID={testID}>
      {label === undefined ? null : <Text variant="label">{label}</Text>}
      {caption === undefined ? null : <Text variant="caption">{caption}</Text>}
      <View style={segmented ? styles.segments : styles.row}>
        {options.map((option) => (
          // Every chip gets a cell so the segmented row has something to divide
          // equally; in `wrap` the cell is invisible and takes the chip's width.
          <View key={String(option.value)} style={segmented ? styles.segment : null}>
            <Chip
              label={option.label}
              accessibilityLabel={option.accessibilityLabel ?? option.label}
              tone={tone}
              selected={isSelected(selected, option.value)}
              disabled={disabled || option.disabled === true}
              fullWidth={segmented}
              onPress={() => onSelect(option.value)}
              testID={testID === undefined ? undefined : `${testID}-${option.value}`}
            />
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  segments: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: spacing.sm,
  },
  segment: {
    // `minWidth: 0` is what lets a cell go narrower than its own label on the
    // web build, where a flex item refuses to shrink past its content without it.
    flex: 1,
    minWidth: 0,
  },
});
