const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Yamap не входит в Expo Go — не подтягиваем в JS-бандл (иначе падение при загрузке нативного модуля).
config.resolver.blockList = [
  ...(Array.isArray(config.resolver.blockList)
    ? config.resolver.blockList
    : config.resolver.blockList
      ? [config.resolver.blockList]
      : []),
  /node_modules[\\/]react-native-yamap[\\/].*/,
  /screens[\\/]map[\\/]MapScreenYamap\.tsx$/,
];

module.exports = config;
