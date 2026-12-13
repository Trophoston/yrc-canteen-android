/* global __dirname */
const { withAppBuildGradle, withMainApplication, withDangerousMod } = require('expo/config-plugins');
const { copyFile, mkdir } = require('node:fs/promises');
const path = require('node:path');

// Keep the Android worker and local notification bridge across clean Expo prebuilds.
module.exports = function withCanteenSync(config) {
  withAppBuildGradle(config, mod => {
    const file = mod.modResults;
    for (const dependency of [
      'implementation("androidx.work:work-runtime:2.8.1")',
      'implementation("androidx.concurrent:concurrent-futures:1.1.0")',
      // React Native already bundles Guava at runtime and replaces the standalone
      // ListenableFuture dependency with an empty jar on the compile classpath.
      'compileOnly("com.google.guava:guava:28.1-android") { transitive = false }',
    ]) {
      if (!file.contents.includes(dependency)) {
        file.contents = file.contents.replace(/^dependencies \{/m, `dependencies {
    ${dependency}`);
      }
    }
    return mod;
  });
  withMainApplication(config, mod => {
    const file = mod.modResults;
    if (!file.contents.includes('add(CanteenPackage())')) {
      file.contents = file.contents.replace('PackageList(this).packages.apply {',
        'PackageList(this).packages.apply {\n              add(CanteenPackage())');
    }
    if (!file.contents.includes('add(CanteenPackage())')) throw new Error('Canteen native package registration failed');
    return mod;
  });
  return withDangerousMod(config, ['android', async mod => {
    const main = path.join(mod.modRequest.platformProjectRoot, 'app/src/main');
    for (const name of ['CanteenSync.kt', 'BalanceAlerts.kt', 'ic_canteen_alert.xml']) {
      const dir = path.join(main, name.endsWith('.xml') ? 'res/drawable' : 'java/com/anonymous/yrccanteenandroid');
      await mkdir(dir, { recursive: true });
      await copyFile(path.join(__dirname, 'canteen', name), path.join(dir, name));
    }
    return mod;
  }]);
};
