/**
 * Adds the on-device accessibility audit (plugins/a11y-audit/A11yAudit.kt) to the Android app,
 * only when LENDSHELF_A11Y_AUDIT=1 at prebuild time. Store builds (EAS) never set it, so they
 * don't contain the audit or its library. Even when built in, the audit stays off until
 * `adb shell setprop debug.lendshelf.a11y 1` (scripts/a11y-android.mjs does this).
 *
 *   LENDSHELF_A11Y_AUDIT=1 APP_ENV=dev npx expo prebuild -p android --no-install
 *
 * Prebuild regenerates android/ and deletes android/local.properties: back it up first and put
 * it back afterwards (on this Windows machine it points cmake.dir at Visual Studio's CMake, whose
 * ninja handles paths over 260 characters; without it the native build fails).
 *
 * The engine is Google's Accessibility Test Framework, the same checks the Accessibility
 * Scanner app runs.
 */
/* global __dirname */
const fs = require('fs');
const path = require('path');
const {
  withAndroidManifest,
  withAppBuildGradle,
  withDangerousMod,
} = require('expo/config-plugins');

const ATF =
  'com.google.android.apps.common.testing.accessibility.framework:accessibility-test-framework:4.1.1';
// ATF returns Guava collections but keeps Guava off the compile classpath.
const GUAVA = 'com.google.guava:guava:33.3.1-android';
const PROVIDER = 'com.lendshelf.app.a11y.A11yAuditProvider';
const MARK = '// lendshelf-a11y-audit';

module.exports = function withA11yAudit(config) {
  if (process.env.LENDSHELF_A11Y_AUDIT !== '1') return config;

  config = withAppBuildGradle(config, (cfg) => {
    if (!cfg.modResults.contents.includes(MARK)) {
      cfg.modResults.contents = cfg.modResults.contents.replace(
        /dependencies\s*\{/,
        (m) => `${m}\n    ${MARK}\n    implementation("${ATF}")\n    implementation("${GUAVA}")`
      );
    }
    return cfg;
  });

  config = withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application[0];
    app.provider = app.provider ?? [];
    if (!app.provider.some((p) => p.$['android:name'] === PROVIDER)) {
      app.provider.push({
        $: {
          'android:name': PROVIDER,
          'android:authorities': `${cfg.android?.package ?? 'com.karanshah229.lendshelf'}.a11yaudit`,
          'android:exported': 'false',
        },
      });
    }
    return cfg;
  });

  config = withDangerousMod(config, [
    'android',
    (cfg) => {
      const root = cfg.modRequest.platformProjectRoot;
      const dir = path.join(root, 'app', 'src', 'main', 'java', 'com', 'lendshelf', 'app', 'a11y');
      fs.mkdirSync(dir, { recursive: true });
      fs.copyFileSync(
        path.join(__dirname, 'a11y-audit', 'A11yAudit.kt'),
        path.join(dir, 'A11yAudit.kt')
      );
      const rules = path.join(root, 'app', 'proguard-rules.pro');
      const keep = `\n${MARK.replace('//', '#')}\n-keep class com.google.android.apps.common.testing.accessibility.** { *; }\n-keep class com.lendshelf.app.a11y.** { *; }\n-dontwarn com.google.android.apps.common.testing.accessibility.**\n-dontwarn com.google.common.**\n-dontwarn org.checkerframework.**\n`;
      const current = fs.existsSync(rules) ? fs.readFileSync(rules, 'utf8') : '';
      if (!current.includes(MARK.replace('//', '#'))) fs.writeFileSync(rules, current + keep);
      return cfg;
    },
  ]);

  return config;
};
