import AsyncStorage from '@react-native-async-storage/async-storage';
import type { BalanceAlert } from './syncPolicy';

export type NotificationItem = BalanceAlert & { id: string; createdAt: number };

const PREFIX = 'canteen.alert.';
const READ = 'canteen.readThrough';
const listeners = new Set<() => void>();

export function subscribeInbox(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

// A background task and a test notification can arrive together. Give each its
// own key so neither write can overwrite the other's history.
export async function recordAlert(alert: BalanceAlert) {
  const createdAt = Date.now();
  const id = createdAt + '-' + Math.random().toString(36).slice(2);
  await AsyncStorage.setItem(PREFIX + id, JSON.stringify({ ...alert, createdAt, id }));
  listeners.forEach(update => update());
}

async function inboxKeys() {
  return (await AsyncStorage.getAllKeys()).filter(key => key.startsWith(PREFIX));
}

export async function loadInbox(open: boolean) {
  const [keys, lastRead] = await Promise.all([inboxKeys(), AsyncStorage.getItem(READ)]);
  if (!open) {
    const unread = keys.filter(key => parseInt(key.slice(PREFIX.length), 10) > Number(lastRead || 0)).length;
    return { items: [], unread };
  }
  const items: NotificationItem[] = [];
  for (const [, raw] of await AsyncStorage.multiGet(keys)) {
    if (!raw) continue;
    try {
      const item: NotificationItem = JSON.parse(raw);
      if (typeof item?.id === 'string' && Number.isFinite(item.createdAt) &&
          typeof item.title === 'string' && typeof item.body === 'string' &&
          ['topup', 'low', 'spending', 'test'].includes(item.kind)) items.push(item);
    } catch { /* Keep the rest of the inbox readable after a corrupt row. */ }
  }
  items.sort((a, b) => b.createdAt - a.createdAt);
  if (items.length) await AsyncStorage.setItem(READ, String(items[0].createdAt));
  return { items, unread: 0 };
}

export async function clearInbox() {
  await AsyncStorage.multiRemove([READ, ...await inboxKeys()]);
  listeners.forEach(update => update());
}
