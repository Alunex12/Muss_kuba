const { withGradleProperties } = require('expo/config-plugins');

/**
 * Builds only for the processors named in MUSSKUBA_PROCESSORS, which eas.json sets for the APK that testers get.
 * Without it, every type is built: the app bundle for Google Play needs them, and Play sends each phone only its own.
 */
module.exports = (config) => {
  const only = process.env.MUSSKUBA_PROCESSORS;
  if (!only) return config;
  if (!/^(?:armeabi-v7a|arm64-v8a|x86|x86_64)(?:,(?:armeabi-v7a|arm64-v8a|x86|x86_64))*$/.test(only)) throw new Error(`plugins/processors.js: MUSSKUBA_PROCESSORS is "${only}".`);
  return withGradleProperties(config, (c) => {
    c.modResults = [...c.modResults.filter((x) => x.type !== 'property' || x.key !== 'reactNativeArchitectures'), { type: 'property', key: 'reactNativeArchitectures', value: only }];
    return c;
  });
};
