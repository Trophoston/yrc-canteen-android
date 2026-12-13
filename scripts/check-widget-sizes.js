// Run after 'npx expo prebuild --platform android' to check the actual launcher resources.
/* global __dirname */
const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');
const path = require('node:path');
const { XML } = require('expo/config-plugins');
const { expo } = require('../app.json');

const widgets = expo.plugins.find(plugin => plugin[0] === 'react-native-android-widget')[1].widgets;
const main = path.resolve(__dirname, '../android/app/src/main');

async function checkProviders() {
  const manifest = await XML.readXMLAsync({ path: path.join(main, 'AndroidManifest.xml') });
  const receivers = manifest.manifest.application[0].receiver;
  const sizes = new Set(widgets.map(widget => widget.name));
  assert.equal(sizes.size, widgets.length, 'Duplicate widget provider');
  for (const size of ['2x1', '4x1', '2x2', '4x2', '4x3', '3x4']) {
    assert(sizes.has('Canteen' + size), 'Missing widget ' + size);
  }
  for (const widget of widgets) {
    const { name, targetCellWidth: cols, targetCellHeight: rows } = widget;
    assert.equal(name, `Canteen${cols}x${rows}`);
    const receiver = receivers.find(r => r.$['android:name'].endsWith('.widget.' + name));
    assert(receiver, 'Missing receiver ' + name);
    const resource = 'widgetprovider_' + name.toLowerCase();
    assert.equal(receiver['meta-data'][0].$['android:resource'], '@xml/' + resource);
    const xml = await XML.readXMLAsync({ path: path.join(main, 'res/xml', resource + '.xml') });
    const attrs = xml['appwidget-provider'].$;
    // Placement uses the preset. Subsequent resizes can use the entire grid.
    assert.equal(attrs['android:targetCellWidth'], String(cols));
    assert.equal(attrs['android:targetCellHeight'], String(rows));
    assert.equal(attrs['android:minWidth'], (70 * cols - 30) + 'dp', name);
    assert.equal(attrs['android:minHeight'], (70 * rows - 30) + 'dp', name);
    assert.equal(attrs['android:minResizeWidth'], '110dp');
    assert.equal(attrs['android:minResizeHeight'], '40dp');
    assert.equal(attrs['android:maxResizeWidth'], undefined);
    assert.equal(attrs['android:maxResizeHeight'], undefined);
    assert.equal(attrs['android:resizeMode'], 'horizontal|vertical');
    const preview = attrs['android:previewImage'].slice(1) + '.png';
    const bundled = await readFile(path.join(main, 'res', preview));
    const expected = await readFile(path.resolve(__dirname, '..', widget.previewImage));
    assert(bundled.equals(expected), 'Stale launcher preview for ' + name);
    console.log(name, 'passed');
  }
}

checkProviders().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
