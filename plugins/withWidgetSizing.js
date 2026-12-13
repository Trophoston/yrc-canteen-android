const { withFinalizedMod, XML } = require('expo/config-plugins');
const { readdir } = require('node:fs/promises');
const path = require('node:path');

// react-native-android-widget 0.17 writes the default sizes but doesn't
// expose minResizeWidth/Height. Apply those after it generates the XML.
module.exports = function withWidgetSizing(config) {
  return withFinalizedMod(config, ['android', async (mod) => {
    const dir = path.join(mod.modRequest.platformProjectRoot, 'app/src/main/res/xml');
    const files = (await readdir(dir)).filter(name => /^widgetprovider_canteen\d+x\d+\.xml$/.test(name));
    if (!files.length) throw new Error('No YRC widget providers were generated');
    for (const file of files) {
      const filename = path.join(dir, file);
      const xml = await XML.readXMLAsync({ path: filename });
      const attributes = xml['appwidget-provider'].$;
      attributes['android:minResizeWidth'] = '110dp';
      attributes['android:minResizeHeight'] = '40dp';
      await XML.writeXMLAsync({ path: filename, xml });
    }
    return mod;
  }]);
};
