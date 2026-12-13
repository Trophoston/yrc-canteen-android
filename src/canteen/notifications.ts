import { PermissionsAndroid, Platform } from 'react-native';
import { recordAlert } from './inbox';
import { androidSync } from './nativeSync';
import type { BalanceAlert } from './syncPolicy';

export async function notificationsEnabled() {
  return androidSync ? androidSync.notificationsEnabled() : false;
}

export async function requestNotifications() {
  if (!androidSync) return false;
  if (Number(Platform.Version) >= 33) {
    const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
    if (result !== PermissionsAndroid.RESULTS.GRANTED) return false;
  }
  return notificationsEnabled();
}

export async function openNotificationSettings() {
  await androidSync?.openNotificationSettings();
}

export async function postAlert(alert: BalanceAlert, deliver = true) {
  // A storage failure should not suppress a time-sensitive Android alert.
  await recordAlert(alert).catch(() => undefined);
  return deliver && androidSync ? androidSync.notifyBalance(alert.kind, alert.title, alert.body) : false;
}

export function sendTestNotification() {
  return postAlert({
    kind: 'test',
    title: 'พร้อมแล้ว มื้อนี้จัดกะเพราป่ะ',
    body: 'ตัวอย่างเท่านั้น  •  ใช้ไป ฿35.00  •  คงเหลือ ฿260.00',
  });
}
