// Run with node scripts/check-menu.js. No device or internet access required.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');
const { MENU_DATA, MENU_CATEGORIES, filterMenu, drawMenu } = require('../assets/menu-data');

test('all 100 Thai lunch ideas have unique names and a category', () => {
  assert.equal(MENU_DATA.length, 100);
  assert.equal(new Set(MENU_DATA.map(item => item.name)).size, MENU_DATA.length);
  assert.equal(MENU_CATEGORIES.length, 6);
  for (const item of MENU_DATA) {
    assert.match(item.name, /[ก-ฮ]/);
    assert.equal(item.name.trim(), item.name);
    assert.ok(MENU_CATEGORIES.includes(item.category));
  }
  for (const category of MENU_CATEGORIES) {
    assert.ok(filterMenu([category]).length > 1);
  }
});

test('any category and named dishes can be combined, narrowed and reset', () => {
  const dishes = ['ข้าวซอยไก่', 'ผัดซีอิ๊วหมู', 'บัวลอยไข่หวาน'];
  const categories = ['เส้น', 'อาหารเหนือ'];
  const byName = filterMenu([], dishes);
  assert.deepEqual(new Set(byName.map(dish => dish.name)), new Set(dishes));
  assert.deepEqual(filterMenu(categories), MENU_DATA.filter(item => categories.includes(item.category)));
  assert.deepEqual(filterMenu(categories, dishes), byName.filter(item => item.category !== 'ของหวาน'));
  assert.deepEqual(filterMenu(['ของกินเล่น'], dishes), []);
  assert.deepEqual(filterMenu(), MENU_DATA);
});

test('draws always respect the shortlist and avoid consecutive repeats when possible', () => {
  const pool = filterMenu([], ['ข้าวไข่ข้นปูอัด', 'ขนมจีนน้ำเงี้ยว']);
  let previous;
  for (let draw = 0; draw < 20; draw += 1) {
    const next = drawMenu(pool, previous);
    assert.ok(pool.includes(next));
    assert.notEqual(previous, next.name);
    previous = next.name;
  }
  assert.equal(drawMenu([pool[0]], pool[0].name), pool[0]);
  assert.equal(drawMenu([]), null);
});

test('the same data and draws work in classic browser scripts with no module loader', () => {
  const browser = {};
  runInNewContext(readFileSync(require.resolve('../assets/menu-data'), 'utf8'), browser);
  assert.equal(runInNewContext('MENU_DATA.length', browser), MENU_DATA.length);
  assert.equal(runInNewContext('MENU_CATEGORIES.join()', browser), MENU_CATEGORIES.join());
  assert.equal(runInNewContext('drawMenu(filterMenu(["ของหวาน"])).category', browser), 'ของหวาน');
});
