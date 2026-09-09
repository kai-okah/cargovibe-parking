// expo-router finds routes with require.context, which Babel only allows when
// babel-preset-expo is configured. The blank template ships no babel config,
// so the web bundler coped but a native bundle failed with a 500.

module.exports = function (api) {
  api.cache(true);

  return {
    presets: ['babel-preset-expo'],
  };
};
