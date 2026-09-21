import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { fontAssets } from '../design/typography';

/**
 * Hofy is a typographic product: rendering a screen in the system face and then
 * swapping it for Playfair is a visible flash, so the splash stays up until the
 * two families are in memory.
 *
 * `preventAutoHideAsync` is called at module scope — before React mounts —
 * because by the time an effect runs the splash has already gone.
 */
void SplashScreen.preventAutoHideAsync();

export interface FontState {
  /** Whether the app may paint. True once the fonts loaded, or failed to. */
  readonly ready: boolean;
  readonly error: Error | null;
}

export function useAppFonts(): FontState {
  const [loaded, error] = useFonts(fontAssets);
  // A font that cannot be fetched must not hold the app hostage: the system
  // face is worse-looking, not broken, and a blank splash forever is worse.
  const ready = loaded || error !== null;

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  return { ready, error };
}
