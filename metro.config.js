const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Allow Metro to bundle the .tflite model file as an asset.
config.resolver.assetExts.push('tflite');

module.exports = config;
