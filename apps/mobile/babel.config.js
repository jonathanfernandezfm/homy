/**
 * `babel-preset-expo` already installs the Reanimated plugin (worklets) and the
 * expo-router plugin, so this file only needs to name the preset.
 */
module.exports = (api) => {
  api.cache(true);
  return {
    presets: [['babel-preset-expo', { jsxImportSource: 'react' }]],
  };
};
