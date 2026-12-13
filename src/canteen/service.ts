import { AppState } from 'react-native';
import { publishWidgets } from '@/widget/publish';
import { fetchCanteenSnapshot } from './api';
import { clearInbox } from './inbox';
import { toSatang } from './money';
import { androidSync, withSyncLock } from './nativeSync';
import { postAlert } from './notifications';
import { balanceAlert, inNotificationHours, shouldFetch } from './syncPolicy';
import {
  applyAppearance, clearCredentials, clearPreferences, clearWidgetState, DEFAULT_PREFERENCES,
  DEFAULT_STATE, loadCredentials, loadPreferences, loadWidgetState as loadStoredState,
  saveCredentials, saveDebugHtml, savePreferences, saveWidgetState,
} from './storage';
import type { Credentials, WidgetPreferences, WidgetState } from './types';

export type LogHandler = (message: string) => void;
type Automatic = 'foreground' | 'background';

export async function loadWidgetState(): Promise<WidgetState> {
  const [state, preferences] = await Promise.all([loadStoredState(), loadPreferences()]);
  return applyAppearance(state, preferences);
}

export async function updateAppearance(partial: Partial<WidgetPreferences>): Promise<WidgetState> {
  const [state, preferences] = await Promise.all([loadStoredState(), savePreferences(partial)]);
  return applyAppearance(state, preferences);
}

export async function scheduleSync(signedIn: boolean, minutes: number) {
  await androidSync?.schedule(signedIn ? minutes : 0);
}

export async function persistCredentials(credentials: Credentials, logger?: LogHandler) {
  return manualSync(credentials, logger);
}

export async function refreshWidgetState(logger?: LogHandler) {
  return manualSync(null, logger);
}

async function manualSync(account: Credentials | null, logger?: LogHandler): Promise<WidgetState> {
  try {
    const result = await withSyncLock(false, () => syncAccount(account, logger));
    if (result) return result;
  } catch {
    logger?.('เช็กยอดไม่สำเร็จ ลองใหม่อีกครั้ง');
  }
  // A failed attempt must never erase a good balance or reset the alert baseline.
  return { ...DEFAULT_STATE, status: 'error', errorMessage: 'อัปเดตไม่สำเร็จ' };
}

export async function automaticSync(source: Automatic) {
  try {
    return await withSyncLock(true, () => syncAccount(null, undefined, source));
  } catch {
    // Let the next regular check retry. No failure notifications or sign-in loops.
    return null;
  }
}

async function syncAccount(account: Credentials | null, logger?: LogHandler, source?: Automatic) {
  const [saved, prefs, previous] = await Promise.all([
    loadCredentials(), loadPreferences(), loadStoredState(),
  ]);
  if (account && saved) throw new Error('ออกจากระบบก่อนเปลี่ยนบัญชี');
  const credentials = account ?? saved;
  if (!credentials) return source ? null : applyAppearance(DEFAULT_STATE, prefs);
  if (source) {
    if ((source === 'foreground') !== (AppState.currentState === 'active')) return null;
    if (!shouldFetch(source, prefs.autoRefreshMinutes, previous.lastUpdatedAt, Date.now())) return null;
  }

  logger?.('เริ่มดึงข้อมูลยอดเงินล่าสุด');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  const snapshot = await fetchCanteenSnapshot(credentials, controller.signal, !!account, logger)
    .finally(() => clearTimeout(timeout));
  if (toSatang(snapshot.balanceText) === null) throw new Error('ไม่พบยอดเงินที่ถูกต้อง');

  if (account) {
    await clearWidgetState();
    await clearInbox();
    await androidSync?.clearAlerts();
    await saveCredentials({ ...account, userType: snapshot.userType });
  }
  if (logger && snapshot.debugHtml) await saveDebugHtml(snapshot.debugHtml);
  logger?.('อัปเดตยอดเงินสำเร็จ');
  // Preferences may have changed while the student was waiting for the portal.
  const latest = await loadPreferences();
  const state = applyAppearance({
    status: 'ready',
    balance: snapshot.balanceText,
    ownerName: snapshot.ownerName,
    lastUpdatedAt: snapshot.fetchedAt,
    theme: latest.theme,
    extras: snapshot.extras ?? null,
  }, latest);
  // Commit before posting. The next process, retry or widget reads this baseline.
  await saveWidgetState(state);
  const alert = !account && previous.status === 'ready'
    ? balanceAlert(previous.balance, snapshot.balanceText, latest) : null;
  if (alert) {
    const deliver = inNotificationHours(Date.now(), latest.notificationStart, latest.notificationEnd);
    await postAlert(alert, deliver).catch(() => false);
  }
  if (!source || previous.balance !== state.balance ||
      JSON.stringify(previous.extras) !== JSON.stringify(state.extras) ||
      new Date(previous.lastUpdatedAt ?? 0).toDateString() !== new Date(snapshot.fetchedAt).toDateString()) {
    await publishWidgets(state);
  }
  return state;
}

export { DEFAULT_PREFERENCES, loadCredentials, loadPreferences as loadPreferencesWithDefaults };

export async function logout(logger?: LogHandler): Promise<WidgetState> {
  const cleared = await withSyncLock(false, async () => {
    await clearCredentials();
    await clearWidgetState();
    await clearPreferences();
    await clearInbox();
    await androidSync?.clearAlerts();
    const state = applyAppearance(DEFAULT_STATE, DEFAULT_PREFERENCES);
    await publishWidgets(state);
    return state;
  });
  if (!cleared) throw new Error('ออกจากระบบไม่สำเร็จ');
  logger?.('ออกจากระบบและล้างข้อมูลในเครื่องแล้ว');
  return cleared;
}
