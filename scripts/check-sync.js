// Run with node scripts/check-sync.js. No Android runtime, credentials or network required.
/* global __dirname */
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');
const ts = require('typescript');
const phrases = require('../assets/lunch-lines');

// Load the production TypeScript directly, including its Expo path alias.
function load(name, imports = {}, globals = {}) {
  const filename = path.join(__dirname, '../src/canteen', name + '.ts');
  const { outputText } = ts.transpileModule(readFileSync(filename, 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  });
  const exports = {};
  runInNewContext(outputText, { exports, require: key => imports[key], ...globals }, { filename });
  return exports;
}

const money = load('money');
const policy = load('syncPolicy', { './money': money, '@/assets/lunch-lines': phrases });
const { FOREGROUND_INTERVAL, backgroundInterval, thresholdInBaht, inSchoolHours, shouldFetch, balanceAlert,
  SYNC_INTERVALS, clockMinute, formatTime, inNotificationHours } = policy;
const allAlerts = { notificationsOn: true, notifySpending: true, notifyTopUp: true, notifyLowBalance: true, lowBalanceThreshold: 25 };
const lowOnly = { ...allAlerts, notifySpending: false, notifyTopUp: false };
const account = { username: 'sample', password: 'test-placeholder', userType: 'student' };

test('satang amounts round-trip without floating point errors', () => {
  const { toSatang, formatSatang } = money;
  assert.equal(toSatang(' ฿1,234.5 '), 123450);
  assert.equal(toSatang('0.01 บาท'), 1);
  assert.equal(toSatang('+฿25'), 2500);
  assert.equal(toSatang('-฿10.05'), -1005);
  assert.equal(formatSatang(123456789), '฿1,234,567.89');
  for (const amount of [-200, 0, 1, 2499, 2500, 999999]) {
    assert.equal(toSatang(formatSatang(amount)), amount);
  }
  for (const invalid of [null, undefined, '', '฿', '1,23', '฿0.001', '-฿-25', '1e2', '123456789012345678']) {
    assert.equal(toSatang(invalid), null);
  }
});

test('all seven sync choices and the low-balance threshold validate independently', () => {
  assert.deepEqual([...SYNC_INTERVALS], [1, 5, 15, 30, 60, 120, 0]);
  for (const minutes of SYNC_INTERVALS) assert.equal(backgroundInterval(minutes), minutes);
  for (const invalid of [2, 10, -1, null, undefined]) assert.equal(backgroundInterval(invalid), 15);
  for (const amount of [1, 25, 75, 9999]) assert.equal(thresholdInBaht(amount), amount);
  for (const invalid of [0, 1.25, 10000, null, undefined]) assert.equal(thresholdInBaht(invalid), 25);
});

test('notification windows follow Bangkok time across midnight, independent of school hours', () => {
  assert.equal(formatTime(0), '00:00');
  assert.equal(formatTime(485), '08:05');
  assert.equal(formatTime(1439), '23:59');
  for (const invalid of [-1, 1440, 5.5, null, '480']) assert.equal(clockMinute(invalid, 123), 123);
  const midnight = Date.parse('2026-06-15T00:00:00+07:00');
  const minute = 60_000;
  const allowed = (offset, start, end) => inNotificationHours(midnight + offset, start, end);
  for (const [start, end] of [[0, 60], [485, 785], [1300, 0], [1300, 331]]) {
    assert.equal(allowed(start * minute - 1, start, end), false);
    assert.equal(allowed(start * minute, start, end), true);
    assert.equal(allowed(end * minute - 1, start, end), true);
    assert.equal(allowed(end * minute, start, end), false);
  }
  for (const offset of [-1, 0, 1]) assert.equal(allowed(offset, 1300, 331), true);
  for (const offset of [0, 720, 1439]) assert.equal(allowed(offset * minute, 720, 720), true);
});

test('the background window uses Bangkok time, including 07:00 and excluding 16:00', () => {
  const start = Date.parse('2026-06-15T07:00:00+07:00');
  const end = Date.parse('2026-06-15T16:00:00+07:00');
  const originalZone = process.env.TZ;
  try {
    for (const zone of ['Asia/Bangkok', 'America/Los_Angeles', 'UTC']) {
      process.env.TZ = zone;
      for (const [now, allowed] of [[start - 1, false], [start, true], [end - 1, true], [end, false]]) {
        assert.equal(inSchoolHours(now), allowed, zone);
        for (const minutes of SYNC_INTERVALS) {
          assert.equal(shouldFetch('background', minutes, null, now), allowed && minutes !== 0, zone);
        }
        assert.equal(inNotificationHours(now, 420, 960), allowed, zone);
        assert.equal(shouldFetch('foreground', 0, null, now), true);
      }
    }
  } finally {
    if (originalZone === undefined) delete process.env.TZ;
    else process.env.TZ = originalZone;
  }
});

test('foreground and background checks share a cooldown even after manual refresh', () => {
  const now = Date.parse('2026-06-15T05:00:00Z');
  assert.equal(FOREGROUND_INTERVAL, 60000);
  assert.equal(shouldFetch('background', 1, now - 54000, now), false);
  assert.equal(shouldFetch('background', 1, now - 55000, now), true);
  assert.equal(shouldFetch('foreground', 1, now - 55000, now), false);
  for (const source of ['foreground', 'background']) {
    assert.equal(shouldFetch(source, 15, now - 30000, now), false);
    assert.equal(shouldFetch(source, 15, now - 60000, now), true);
    assert.equal(shouldFetch(source, 15, now + 1000, now), true, 'recover after a backwards clock change');
  }
});

test('ignore first sync, unreadable amounts and unchanged balances, including formatting changes', () => {
  for (const [before, after] of [[null, '20'], ['?', '20'], ['75', '—'], ['20', '20'], ['฿1,000.00', '1000 บาท']]) {
    assert.equal(balanceAlert(before, after, allAlerts), null);
  }
});

test('only enabled alert types report the change and new balance', () => {
  for (const after of ['20', '40', '60']) {
    assert.equal(balanceAlert('50', after, { ...allAlerts, notificationsOn: false }), null);
  }
  const spent = balanceAlert('100.10', '80.09', allAlerts);
  assert.equal(spent.kind, 'spending');
  assert.match(spent.title, /฿20\.01/);
  assert.match(spent.body, /฿80\.09/);
  const added = balanceAlert('50', '1,050', allAlerts);
  assert.equal(added.kind, 'topup');
  assert.match(added.title, /฿1,000\.00/);
  assert.match(added.body, /฿1,050\.00/);
  assert.equal(balanceAlert('80', '50', lowOnly), null);
  assert.equal(balanceAlert('50', '80', lowOnly), null);
  assert.equal(balanceAlert('50', '10', { ...lowOnly, notifyLowBalance: false }), null);
  assert.equal(balanceAlert('50', '10', { ...allAlerts, notifyLowBalance: false }).kind, 'spending');
});

test('a low balance alerts once per crossing and resets at the threshold', () => {
  for (const [before, after, expected] of [
    ['26', '25', null], ['25', '24.99', 'low'], ['24.99', '24.99', null],
    ['24.99', '10', null], ['10', '25', null], ['25', '0', 'low'],
  ]) {
    assert.equal(balanceAlert(before, after, lowOnly)?.kind ?? null, expected);
  }
  const custom = { ...lowOnly, lowBalanceThreshold: 50 };
  assert.equal(balanceAlert('51', '50', custom), null);
  const alert = balanceAlert('50', '49.99', custom);
  assert.equal(alert.kind, 'low');
  assert.match(alert.body, /฿50\.00/);
  assert(!phrases.TOP_UP_LINES.includes(alert.title));
  assert(!phrases.TOP_UP_LINES.includes(balanceAlert('50', '25', custom).title));
});

test('one combined spending and low alert uses the Thai reminders below ฿25', () => {
  const { TOP_UP_LINES, LUNCH_LINES } = phrases;
  assert.equal(TOP_UP_LINES.length, 20);
  assert.equal(new Set(TOP_UP_LINES).size, 20);
  for (const line of TOP_UP_LINES) {
    assert.match(line, /เติม/);
    assert(!LUNCH_LINES.includes(line));
  }
  const alert = balanceAlert('25', '24.99', allAlerts);
  assert.equal(alert.kind, 'low');
  assert(TOP_UP_LINES.includes(alert.title));
  assert.match(alert.body, /฿0\.01/);
  assert.match(alert.body, /฿24\.99/);
  assert.equal(balanceAlert('24.99', '24.99', allAlerts), null);
  assert.equal(balanceAlert('24.99', '23', allAlerts).kind, 'spending');
});

// Share one in-memory phone across each test's simulated app and widget runtimes.
function phone() {
  const storage = new Map();
  const secure = new Map();
  const events = [];
  const widgets = [];
  const schedules = [];
  let locked = false;
  const portal = { now: Date.parse('2026-06-15T08:00:00+07:00'), balance: '฿100.00', checks: 0 };
  const bridge = {
    tryLock: async () => { if (locked) return false; locked = true; return true; },
    unlock: async () => { locked = false; },
    clearAlerts: async () => {},
    schedule: async minutes => { schedules.push(minutes); },
    notifyBalance: async kind => { events.push(kind); return true; },
    notificationsEnabled: async () => true,
  };
  const rn = { AppState: { currentState: 'background' }, Platform: { OS: 'android' }, NativeModules: { CanteenSync: bridge } };
  const globals = { AbortController, URL, setTimeout, clearTimeout, Date: class extends Date { static now() { return portal.now; } } };
  const asyncStorage = { default: {
    getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value),
    removeItem: key => storage.delete(key), multiRemove: keys => keys.forEach(key => storage.delete(key)),
    getAllKeys: () => [...storage.keys()], multiGet: keys => keys.map(key => [key, storage.get(key) ?? null]),
  } };
  const newInbox = () => load('inbox', { '@react-native-async-storage/async-storage': asyncStorage }, globals);
  const inbox = newInbox();
  const native = load('nativeSync', { 'react-native': rn }, globals);
  const notifications = load('notifications', { './nativeSync': native, 'react-native': rn, './inbox': inbox });
  const store = load('storage', {
    './syncPolicy': policy,
    'expo-secure-store': {
      setItemAsync: (key, value) => secure.set(key, value), getItemAsync: key => secure.get(key),
      deleteItemAsync: key => secure.delete(key),
    },
    '@react-native-async-storage/async-storage': asyncStorage,
  });
  const api = load('api', { './html': load('html') }, {
    ...globals, fetch: async (url, options) => {
      if (options.method === 'POST') portal.checks++;
      const { balance } = portal;
      if (!balance) throw new Error('offline');
      const html = options.method === 'POST' ? '<p class="text-4xl font-bold">' + balance + '</p>' :
        url.includes('history') ? '<p>0</p>' : '<form action="/canteen/login"></form>';
      return { status: 200, headers: { get: () => null }, text: async () => html };
    },
  });
  const service = load('service', {
    'react-native': rn, './money': money, './storage': store, './nativeSync': native, './api': api,
    './syncPolicy': policy, './notifications': notifications, './inbox': inbox,
    '@/widget/publish': { publishWidgets: async state => widgets.push(state.balance) },
  }, globals);
  return { storage, secure, events, widgets, schedules, portal, rn, store, inbox, newInbox, notifications, service };
}

test('defaults, legacy five-minute migration, saved ranges and scheduler choices survive reloads', async () => {
  const { storage, store, service, schedules } = phone();
  const prefs = await store.loadPreferences();
  for (const [key, value] of Object.entries(allAlerts)) assert.equal(prefs[key], value);
  assert.equal(prefs.autoRefreshMinutes, 15);
  assert.equal(prefs.notificationStart, 420);
  assert.equal(prefs.notificationEnd, 960);

  storage.set('canteen.preferences', JSON.stringify({
    autoRefreshMinutes: 5, notifyLowBalance: false, notificationStart: -1, notificationEnd: 1440,
  }));
  const migrated = await store.loadPreferences();
  assert.equal(migrated.autoRefreshMinutes, 15);
  assert.equal(migrated.notifyLowBalance, false);
  assert.equal(migrated.notificationStart, 420);
  assert.equal(migrated.notificationEnd, 960);
  await store.savePreferences({ notificationsOn: false, notificationStart: 1320, notificationEnd: 0 });
  for (const minutes of SYNC_INTERVALS) {
    await store.savePreferences({ autoRefreshMinutes: minutes, notificationStart: -2, notificationEnd: 1441 });
    const saved = await store.loadPreferences();
    assert.equal(saved.autoRefreshMinutes, minutes);
    assert.equal(saved.notificationsOn, false);
    assert.equal(saved.notificationStart, 1320);
    assert.equal(saved.notificationEnd, 0);
    await service.scheduleSync(true, saved.autoRefreshMinutes);
  }
  await service.scheduleSync(false, 1);
  assert.deepEqual(schedules, [...SYNC_INTERVALS, 0]);
});

test('Android permission checks do not prompt and requests respect the OS result', async () => {
  const { rn, notifications } = phone();
  let result = 'denied';
  let prompts = 0;
  rn.PermissionsAndroid = {
    PERMISSIONS: { POST_NOTIFICATIONS: 'android.permission.POST_NOTIFICATIONS' },
    RESULTS: { GRANTED: 'granted' },
    request: async permission => {
      assert.equal(permission, 'android.permission.POST_NOTIFICATIONS');
      prompts++;
      return result;
    },
  };
  rn.Platform.Version = 32;
  assert.equal(await notifications.requestNotifications(), true);
  rn.Platform.Version = 33;
  assert.equal(await notifications.notificationsEnabled(), true);
  assert.equal(prompts, 0);
  assert.equal(await notifications.requestNotifications(), false);
  result = 'granted';
  assert.equal(await notifications.requestNotifications(), true);
  assert.equal(prompts, 2);
  rn.NativeModules.CanteenSync.notificationsEnabled = async () => false;
  assert.equal(await notifications.requestNotifications(), false);
});

test('inbox persists concurrent alerts, read state and test messages, clearing only history', async () => {
  const { portal, inbox, newInbox, notifications, events, store } = phone();
  await store.savePreferences({ autoRefreshMinutes: 30 });
  let updates = 0;
  const unsubscribe = inbox.subscribeInbox(() => updates++);
  const widget = newInbox();
  const spent = balanceAlert('100', '60', allAlerts);
  await Promise.all([notifications.sendTestNotification(), widget.recordAlert(spent)]);
  assert.equal(updates, 1);
  assert.deepEqual(events, ['test']);
  assert.equal((await inbox.loadInbox(false)).unread, 2);
  portal.now += 1000;
  await notifications.postAlert(balanceAlert('60', '110', allAlerts));
  assert.equal(updates, 2);
  const reopened = newInbox();
  assert.equal((await reopened.loadInbox(false)).unread, 3);
  const { items, unread } = await reopened.loadInbox(true);
  assert.equal(unread, 0);
  assert.equal(items.length, 3);
  assert.equal(new Set(items.map(row => row.id)).size, 3);
  assert.equal(items[0].kind, 'topup');
  assert.equal(items[0].createdAt, portal.now);
  assert.equal(items.find(row => row.kind === 'spending').body, spent.body);
  assert.match(items.find(row => row.kind === 'test').body, /ตัวอย่าง/);
  assert.equal((await widget.loadInbox(false)).unread, 0);
  portal.now += 1000;
  await notifications.sendTestNotification();
  assert.equal((await reopened.loadInbox(false)).unread, 1);
  unsubscribe();
  await inbox.clearInbox();
  assert.equal(updates, 3);
  assert.equal((await reopened.loadInbox(false)).unread, 0);
  assert.equal((await reopened.loadInbox(true)).items.length, 0);
  assert.equal((await store.loadPreferences()).autoRefreshMinutes, 30);
});

test('quiet hours keep history, the master switch mutes all alerts, and widgets stay current', async () => {
  const { store, service, widgets, inbox, events, portal } = phone();
  await store.savePreferences({ notificationStart: 22 * 60, notificationEnd: 6 * 60 });
  await service.persistCredentials(account);
  portal.balance = '฿60.00';
  portal.now += 900000;
  await service.automaticSync('background');
  assert.deepEqual(events, []);
  assert.equal((await inbox.loadInbox(false)).unread, 1);
  portal.now = Date.parse('2026-06-15T22:00:00+07:00');
  await service.refreshWidgetState();
  assert.deepEqual(events, [], 'an unchanged balance never replays an earlier quiet alert');
  portal.balance = '฿160.00';
  await service.refreshWidgetState();
  assert.deepEqual(events, ['topup']);
  assert.equal((await inbox.loadInbox(false)).unread, 2);
  await store.savePreferences({ notificationsOn: false });
  portal.balance = '฿10.00';
  await service.refreshWidgetState();
  assert.deepEqual(events, ['topup']);
  assert.equal((await inbox.loadInbox(false)).unread, 2);
  assert.equal(widgets.at(-1), '฿10.00');
  await store.savePreferences({ notificationsOn: true });
  await service.refreshWidgetState();
  assert.deepEqual(events, ['topup']);
});

test('switching accounts requires logout and leaves no previous account history or preferences', async () => {
  const { service, store, portal, inbox, notifications, events } = phone();
  const other = { ...account, username: 'second-student' };
  await service.persistCredentials(account);
  await store.savePreferences({ autoRefreshMinutes: 1, notificationStart: 780 });
  await notifications.sendTestNotification();
  assert.equal((await service.persistCredentials(other)).status, 'error');
  assert.equal(portal.checks, 1);
  assert.equal((await store.loadCredentials()).username, account.username);
  assert.equal((await inbox.loadInbox(false)).unread, 1);
  await service.logout();
  assert.equal(await store.loadCredentials(), null);
  assert.equal((await inbox.loadInbox(true)).items.length, 0);
  assert.equal((await store.loadPreferences()).autoRefreshMinutes, 15);
  assert.equal((await store.loadPreferences()).notificationStart, 420);
  portal.balance = '฿12.00';
  assert.equal((await service.persistCredentials(other)).status, 'ready');
  assert.equal((await store.loadCredentials()).username, other.username);
  assert.equal((await service.loadWidgetState()).balance, portal.balance);
  assert.deepEqual(events, ['test'], 'new logins have their own baseline');
});

test('app and widget sync share the last good balance, session lock and notification baseline', async () => {
  const { storage, secure, events, widgets, portal, rn, store, inbox, service } = phone();
  await store.savePreferences({ ...allAlerts, showPhrases: false });
  assert.equal((await service.persistCredentials(account)).status, 'ready');
  assert(!JSON.stringify([...storage]).includes(account.password));
  assert.equal(secure.size, 1);
  assert.deepEqual(events, []);
  portal.now += 900000;
  portal.balance = '฿20.00';
  await Promise.all([service.automaticSync('background'), service.automaticSync('background')]);
  assert.equal(portal.checks, 2);
  assert.deepEqual(events, ['low']);
  assert.equal((await inbox.loadInbox(false)).unread, 1);
  assert.deepEqual(widgets, ['฿100.00', '฿20.00']);
  assert.equal((await service.loadWidgetState()).showPhrases, false);
  portal.balance = null;
  assert.equal((await service.refreshWidgetState()).status, 'error');
  assert.equal((await service.loadWidgetState()).balance, '฿20.00');
  portal.balance = '฿20.00';
  await service.refreshWidgetState();
  assert.deepEqual(events, ['low']);
  portal.now += 900000;
  portal.balance = '฿120.00';
  rn.AppState.currentState = 'active';
  await service.automaticSync('background');
  assert.deepEqual(events, ['low']);
  await service.automaticSync('foreground');
  assert.deepEqual(events, ['low', 'topup']);
  assert.equal(widgets.at(-1), portal.balance);
  assert.equal((await inbox.loadInbox(false)).unread, 2);
  await service.logout();
  assert.equal(secure.size, 0);
  assert.equal(widgets.at(-1), null);
  assert.equal((await inbox.loadInbox(true)).items.length, 0);
  const count = portal.checks;
  await service.automaticSync('foreground');
  assert.equal(portal.checks, count);
});
