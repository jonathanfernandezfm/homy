import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

interface PackageManifest {
  readonly version?: string;
}

function readVersion(): string {
  try {
    const manifestPath = fileURLToPath(new URL('../package.json', import.meta.url));
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as PackageManifest;
    return manifest.version ?? '0.0.0';
  } catch {
    return '0.0.0';
  }
}

/** Reported by `GET /health` so a deploy can be identified from a probe. */
export const API_VERSION = readVersion();
