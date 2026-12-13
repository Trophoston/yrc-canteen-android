import { NativeModules, Platform } from 'react-native';
import type { BalanceAlert } from './syncPolicy';

interface AndroidSync {
  schedule(minutes: number): Promise<void>;
  pickTime(minutes: number): Promise<number | null>;
  tryLock(token: string): Promise<boolean>;
  unlock(token: string): Promise<void>;
  notificationsEnabled(): Promise<boolean>;
  notifyBalance(kind: BalanceAlert['kind'], title: string, body: string): Promise<boolean>;
  openNotificationSettings(): Promise<void>;
  clearAlerts(): Promise<void>;
}

export const androidSync: AndroidSync | undefined = Platform.OS === 'android' ? NativeModules.CanteenSync : undefined;

// A separate widget runtime can be finishing a request while the app resumes.
// Let manual actions wait for that request. Automatic ticks simply skip it.
export async function withSyncLock<T>(automatic: boolean, task: () => Promise<T>): Promise<T | null> {
  if (!androidSync) return task();
  const token = Date.now() + '-' + Math.random();
  const start = Date.now();
  while (!await androidSync.tryLock(token)) {
    if (automatic) return null;
    if (Date.now() - start >= 25_000) throw new Error('ยอดเงินกำลังอัปเดต ลองอีกครั้งในสักครู่');
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  try {
    return await task();
  } finally {
    await androidSync.unlock(token);
  }
}
