import type { ReactElement } from 'react';
import { View } from 'react-native';
import { spacing } from '../../design/tokens';
import type { MascotPose } from '../../ui/illustrations/cat';
import type { SprigKind } from '../../ui/illustrations/sprigs';
import { EmptyState } from '../../ui/molecules/empty-state';
import { SectionHeader } from '../../ui/molecules/section-header';
import { Screen } from '../../ui/organisms/screen';

export interface PlaceholderProps {
  readonly title: string;
  readonly caption?: string;
  readonly body: string;
  readonly pose?: MascotPose;
  readonly sprig?: SprigKind | null;
  readonly testID?: string;
}

/**
 * The stand-in every route renders until its feature lands (T8–T12).
 *
 * It is built out of the real `Screen`, `SectionHeader` and `EmptyState`, which
 * is the point: the navigation skeleton can be walked end to end in the web
 * preview and it already looks like the product, so a wrong background or a
 * missing safe-area inset shows up now rather than in T12.
 *
 * Replacing one means deleting the `<Placeholder>` and rendering the feature's
 * container in its place; the route file itself does not change.
 */
export function Placeholder({
  title,
  caption,
  body,
  pose = 'peeking',
  sprig = 'olive',
  testID,
}: PlaceholderProps): ReactElement {
  return (
    <Screen sprig={sprig} testID={testID}>
      <View style={{ gap: spacing.xl }}>
        <SectionHeader title={title} caption={caption} />
        <EmptyState title={title} body={body} pose={pose} sprig={null} />
      </View>
    </Screen>
  );
}
