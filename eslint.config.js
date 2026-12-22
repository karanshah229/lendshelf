// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const sonarjs = require('eslint-plugin-sonarjs');
const prettierConfig = require('eslint-config-prettier');

module.exports = defineConfig([
  expoConfig,
  // SonarQube's JavaScript/TypeScript rules, run locally on every lint.
  sonarjs.configs.recommended,
  // Formatting belongs to Prettier; turn off ESLint rules that would fight it.
  prettierConfig,
  {
    rules: {
      // Style findings: shown as warnings (and in SonarQube), not build failures.
      'sonarjs/no-nested-conditional': 'warn',
      'sonarjs/cognitive-complexity': 'warn',
      'sonarjs/no-nested-template-literals': 'warn',
      // Flags short, bounded inputs (names, titles, paths) too; review each one when it comes up.
      'sonarjs/super-linear-regex': 'warn',
      // Named aliases such as `ShelfFilter = string` document intent.
      'sonarjs/redundant-type-aliases': 'off',
      // @typescript-eslint/no-unused-vars covers this and allows `_`-prefixed names.
      'sonarjs/no-unused-vars': 'off',
    },
  },
  {
    files: ['**/__tests__/**', '**/*.test.{ts,tsx}'],
    rules: {
      // Test fixtures use http:// URLs on purpose (to check they are upgraded or refused).
      'sonarjs/no-clear-text-protocols': 'off',
    },
  },
  {
    // The web app resolves `@/` to apps/web/src (its own tsconfig).
    files: ['apps/web/**'],
    settings: {
      'import/resolver': { typescript: { project: 'apps/web/tsconfig.json' } },
    },
  },
  {
    files: ['functions/test/**'],
    rules: {
      // Rules tests assert through assertSucceeds/assertFails, which this rule doesn't recognise.
      'sonarjs/assertions-in-tests': 'off',
      'sonarjs/no-identical-functions': 'warn',
    },
  },
  {
    files: ['scripts/**'],
    rules: {
      // Dev scripts run adb, npx and firebase from PATH by design.
      'sonarjs/no-os-command-from-path': 'off',
      'sonarjs/no-fixed-wait-in-tests': 'warn',
    },
  },
  {
    ignores: [
      'dist/*',
      'dist-apk/*',
      'web-build/*',
      'android/*',
      'ios/*',
      '.expo/*',
      'functions/lib/*',
      'apps/web/dist/*',
      'functions/node_modules/*',
      '.worktree/*',
      'coverage/*',
      'a11y-report/*',
      'builds/*',
      'expo-env.d.ts',
    ],
  },
]);
