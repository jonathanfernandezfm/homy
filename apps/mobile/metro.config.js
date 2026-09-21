// Expo's Metro config already understands monorepos (it walks up to the
// workspace root for `node_modules` and watches every package), so the only
// thing this file adds is the `.js`-specifier shim below. See
// `pnpm-workspace.yaml` for the install-side half, `nodeLinker: hoisted`.
const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');
const packagesRoot = path.join(workspaceRoot, 'packages');

const config = getDefaultConfig(projectRoot);

/**
 * `@hofy/domain` is consumed as TypeScript source and writes its relative
 * imports the way Node's ESM resolver wants them — `export * from
 * './assignment.js'` — even though the file on disk is `assignment.ts`. The
 * TypeScript compiler understands that; Metro's resolver does not, and reports
 * the missing `.js`.
 *
 * Rewriting the specifier is scoped to `packages/*` on purpose: a `.js`
 * extension inside `node_modules` means an actual JavaScript file, and
 * redirecting those would break any dependency that ships both.
 */
const defaultResolver = config.resolver.resolveRequest;

/** `packages/domain/node_modules/…` is a dependency's file, not ours. */
const NODE_MODULES_SEGMENT = `${path.sep}node_modules${path.sep}`;

config.resolver.resolveRequest = (context, moduleName, platform) => {
  const origin = context.originModulePath ?? '';
  const isWorkspacePackage =
    origin.startsWith(packagesRoot + path.sep) && !origin.includes(NODE_MODULES_SEGMENT);
  const isRelativeJs = moduleName.startsWith('.') && moduleName.endsWith('.js');
  const resolve = defaultResolver ?? context.resolveRequest;

  if (isWorkspacePackage && isRelativeJs) {
    return resolve(context, moduleName.slice(0, -'.js'.length), platform);
  }
  return resolve(context, moduleName, platform);
};

module.exports = config;
