module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: [
      // worklets-core powers the Vision Camera frame processor (must come before reanimated)
      ['react-native-worklets-core/plugin'],
      // reanimated plugin has to be listed last
      'react-native-reanimated/plugin',
    ],
  };
};
