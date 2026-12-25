const { withDangerousMod } = require('expo/config-plugins');
const { existsSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

/**
 * Shows the app's own name in the iPhone share menu. expo-sharing names its extension "expo-sharing-extension" there.
 * Must be listed before expo-sharing in app.json: file changes run last to first.
 */
module.exports = (config) => withDangerousMod(config, ['ios', (c) => {
  const file = join(c.modRequest.platformProjectRoot, 'expo-sharing-extension', 'Info.plist');
  const old = existsSync(file) ? readFileSync(file, 'utf8') : '';
  const name = c.name.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const next = old.replace(/(<key>CFBundleDisplayName<\/key>\s*<string>)[^<]*/, (_, start) => start + name);
  // Stops the build instead of shipping the wrong name if a new expo-sharing version changes this file.
  if (next === old) throw new Error('plugins/share-name.js: the share extension has changed. Check this plugin against expo-sharing.');
  writeFileSync(file, next);
  return c;
}]);
