import type { ReactElement, ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  type RefreshControlProps,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { type Edge, SafeAreaView } from 'react-native-safe-area-context';
import { CONTENT_MAX_WIDTH } from '../../design/layout';
import { colors, spacing } from '../../design/tokens';
import { PaperGrain } from '../illustrations/paper-grain';
import { Sprig, type SprigKind } from '../illustrations/sprigs';

export interface ScreenProps {
  readonly children: ReactNode;
  /** Wraps the content in a `ScrollView`. Off for full-bleed screens (scanner). */
  readonly scroll?: boolean;
  /** Which safe-area edges to inset. Tab screens leave `bottom` to the tab bar. */
  readonly edges?: readonly Edge[];
  /** A botanical anchored to the bottom corner (spec §6, "Texture"). */
  readonly sprig?: SprigKind | null;
  readonly sprigSide?: 'left' | 'right';
  readonly padded?: boolean;
  /**
   * Lifts the content above the on-screen keyboard. On for anything with a
   * text field whose submit button sits at the bottom — a sign-in form, the
   * invite-code screen — and off everywhere else, because an empty
   * `KeyboardAvoidingView` still measures itself on every frame.
   */
  readonly avoidKeyboard?: boolean;
  readonly onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  /**
   * A `<RefreshControl>` for pull-to-refresh. Handed in rather than built here
   * because when a screen is refreshing, and what that refetches, is the
   * container's business — and most screens should not have it at all.
   */
  readonly refreshControl?: ReactElement<RefreshControlProps>;
  readonly testID?: string;
}

const DEFAULT_EDGES: readonly Edge[] = ['top', 'left', 'right'];

/**
 * Every screen starts here. It owns the three things that make Homy look like
 * Homy and that no screen should have to remember: the paper background, the
 * grain over it, and a botanical in the corner.
 *
 * The grain and the sprig sit between the background and the content, are
 * `pointerEvents="none"`, and are hidden from screen readers — decoration has
 * to be invisible to everything except the eye.
 *
 * It also owns the reading column: the content is capped at `CONTENT_MAX_WIDTH`
 * and centred, so a browser window twice the width of a phone shows a phone's
 * worth of cards with paper either side rather than a row of stretched ones.
 * The paper, the grain and the sprig stay full-bleed on purpose — the column is
 * the *content's*, not the screen's, and a hard edge down both sides would look
 * like a page inside a page.
 */
export function Screen({
  children,
  scroll = true,
  edges = DEFAULT_EDGES,
  sprig = null,
  sprigSide = 'right',
  padded = true,
  avoidKeyboard = false,
  onScroll,
  refreshControl,
  testID,
}: ScreenProps): ReactElement {
  const content = <View style={[styles.column, padded ? styles.padded : null]}>{children}</View>;

  const body = scroll ? (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      onScroll={onScroll}
      scrollEventThrottle={16}
      refreshControl={refreshControl}
    >
      {content}
    </ScrollView>
  ) : (
    <View style={styles.static}>{content}</View>
  );

  return (
    <View style={styles.root} testID={testID}>
      <PaperGrain />
      {sprig === null ? null : (
        <View style={[styles.sprig, sprigSide === 'left' ? styles.sprigLeft : styles.sprigRight]}>
          {/*
           * Quieter than the 0.28 the drawn sprigs used. The painted stems
           * carry real gouache darks in their stems and shadows, so the same
           * number read as a plant standing in the corner rather than as
           * texture under the paper.
           */}
          <Sprig
            kind={sprig}
            width={132}
            height={176}
            opacity={0.22}
            flipped={sprigSide === 'left'}
          />
        </View>
      )}
      <SafeAreaView style={styles.safe} edges={[...edges]}>
        {avoidKeyboard ? (
          // `padding` on iOS only. Android resizes the window itself when the
          // keyboard opens (`adjustResize`), so naming a behaviour there fights
          // the platform; on web there is no software keyboard at all.
          <KeyboardAvoidingView
            style={styles.safe}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            {body}
          </KeyboardAvoidingView>
        ) : (
          body
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.paper,
    // The sprig hangs 24 px past the bottom edge on purpose. On web that grew
    // the *document* by the same 24 px, so any screen could be dragged down to
    // reveal a white strip under the paper. Clipping it is what the design meant
    // by "anchored to the screen bottom" anyway.
    overflow: 'hidden',
  },
  safe: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: spacing.xxxl,
  },
  static: {
    flex: 1,
  },
  column: {
    flex: 1,
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
  },
  padded: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    gap: spacing.xl,
  },
  sprig: {
    position: 'absolute',
    bottom: -24,
    // In style, not as a prop: the `pointerEvents` prop is deprecated.
    pointerEvents: 'none',
  },
  sprigLeft: {
    left: -36,
  },
  sprigRight: {
    right: -36,
  },
});
