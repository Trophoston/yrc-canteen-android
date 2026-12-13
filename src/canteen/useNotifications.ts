import { showAlert } from '@/src/components/AppAlert';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { clearInbox, loadInbox, subscribeInbox, type NotificationItem } from './inbox';
import { androidSync } from './nativeSync';
import { notificationsEnabled, openNotificationSettings, requestNotifications } from './notifications';
import type { WidgetPreferences } from './types';

const ASKED = 'canteen.askedNotifications';
let asking: Promise<boolean> | undefined;

// Belongs to the installation. Signing out must never prompt a second time.
async function firstOpen() {
  const [allowed, asked] = await Promise.all([notificationsEnabled(), AsyncStorage.getItem(ASKED)]);
  if (asked || AppState.currentState !== 'active') return allowed;
  const enabled = allowed || await requestNotifications();
  await AsyncStorage.setItem(ASKED, '1');
  return enabled;
}

export function useNotifications(loaded: boolean, open: boolean, prefs: WidgetPreferences,
  change: (patch: Partial<WidgetPreferences>) => void) {
  const [allowed, setAllowed] = useState(false);
  const [pending, setPending] = useState(false);
  const [history, setHistory] = useState<{
    items: NotificationItem[]; unread: number; opened: boolean; failed: boolean;
  }>({ items: [], unread: 0, opened: false, failed: false });

  useEffect(() => {
    if (!loaded || Platform.OS !== 'android') return;
    let alive = true;
    const check = () => {
      if (AppState.currentState !== 'active') return;
      asking ??= firstOpen().finally(() => { asking = undefined; });
      asking.then(value => { if (alive) setAllowed(value); }).catch(() => {});
    };
    check();
    const listener = AppState.addEventListener('change', check);
    return () => { alive = false; listener.remove(); };
  }, [loaded]);

  useEffect(() => {
    if (!loaded) return;
    let revision = 0;
    const reload = () => {
      const current = ++revision;
      loadInbox(open).then(result => {
        if (current === revision) setHistory({ ...result, opened: open, failed: false });
      }).catch(() => {
        if (current === revision) setHistory({ items: [], unread: 0, opened: open, failed: true });
      });
    };
    const unsubscribe = subscribeInbox(reload);
    const listener = AppState.addEventListener('change', status => { if (status === 'active') reload(); });
    reload();
    return () => { revision++; unsubscribe(); listener.remove(); };
  }, [loaded, open]);

  const enabled = allowed && prefs.notificationsOn;
  const toggle = useCallback(async () => {
    if (pending) return;
    if (enabled) {
      change({ notificationsOn: false });
      return;
    }
    setPending(true);
    try {
      const grant = await notificationsEnabled() || await requestNotifications();
      setAllowed(grant);
      const noTypes = !prefs.notifySpending && !prefs.notifyTopUp && !prefs.notifyLowBalance;
      change({ notificationsOn: true, ...(noTypes && {
        notifySpending: true, notifyTopUp: true, notifyLowBalance: true,
      }) });
      if (!grant) showAlert('เปิดสิทธิ์แจ้งเตือน', 'อนุญาตให้ YRC Canteen ส่งการแจ้งเตือนในการตั้งค่า Android', [
        { text: 'ไว้ทีหลัง', style: 'cancel' },
        { text: 'เปิดการตั้งค่า', onPress: () => openNotificationSettings().catch(() => {}) },
      ]);
    } catch {
      showAlert('เปิดการแจ้งเตือนไม่สำเร็จ', 'ลองอีกครั้งในการตั้งค่า Android');
    } finally { setPending(false); }
  }, [pending, enabled, change, prefs.notifySpending, prefs.notifyTopUp, prefs.notifyLowBalance]);

  async function clear() {
    try {
      await clearInbox();
      await androidSync?.clearAlerts();
    } catch {
      showAlert('ล้างประวัติไม่สำเร็จ', 'กรุณาลองอีกครั้ง');
    }
  }
  return { ...history, loading: open && !history.opened, allowed, enabled, toggle, pending, clear };
}
