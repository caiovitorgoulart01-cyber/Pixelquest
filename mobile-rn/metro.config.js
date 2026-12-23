const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '..');

const config = getDefaultConfig(projectRoot);

// Allow Metro to watch and bundle only the shared pure TypeScript engine in ../src/
config.watchFolders = [path.resolve(workspaceRoot, 'src')];

// Always resolve React Native dependencies strictly from mobile-rn/node_modules
// so the web React 19 install in the parent folder never collides with RN React 18.
config.resolver.nodeModulesPaths = [path.resolve(projectRoot, 'node_modules')];
config.resolver.disableHierarchicalLookup = true;

// Prevent Metro from crawling the parent web dist/, node_modules/, or .git/
config.resolver.blockList = [
  new RegExp(`^${workspaceRoot.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/node_modules/.*$`),
  new RegExp(`^${workspaceRoot.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/dist/.*$`),
];

module.exports = config;
