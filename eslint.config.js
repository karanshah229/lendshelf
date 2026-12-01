// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: [
      'dist/*',
      'web-build/*',
      'android/*',
      'ios/*',
      '.expo/*',
      'functions/*',
      '.worktree/*',
      'coverage/*',
      'expo-env.d.ts',
    ],
  },
]);
