import { useLocalSearchParams } from 'expo-router';
import type { ReactElement } from 'react';
import { ChoreQrContainer } from '../../../src/features/stickers/chore-qr-container';

/** One chore's sticker, big enough to scan straight off the screen. */
export default function ChoreQrRoute(): ReactElement {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ChoreQrContainer choreId={id} />;
}
