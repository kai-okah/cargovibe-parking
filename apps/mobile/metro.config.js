// Metro does not understand npm workspaces on its own. Without this, importing
// @cargovibe/shared fails: the symlink points outside the app folder, which
// Metro neither watches nor resolves by default.

const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

// Watch the whole repo, so edits in packages/shared trigger a rebuild.
config.watchFolders = [workspaceRoot];

// Look in the app's own node_modules first, then the hoisted root one.
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];

// Stop Metro walking further up the filesystem for node_modules, which would
// otherwise let an unrelated parent folder resolve a package.
config.resolver.disableHierarchicalLookup = true;

module.exports = config;
