import { TOP_UP_LINES } from '@/assets/lunch-lines';
import { formatSatang, toSatang } from './money';
import type { WidgetPreferences } from './types';

export const FOREGROUND_INTERVAL = 60_000;

export const SYNC_INTERVALS = [1, 5, 15, 30, 60, 120, 0];
export function backgroundInterval(minutes: number) {
  return SYNC_INTERVALS.includes(minutes) ? minutes : 15;
}

export function clockMinute(value: number, fallback: number) {
  return Number.isInteger(value) && value >= 0 && value < 1440 ? value : fallback;
}

export function formatTime(minutes: number) {
  const digits = (n: number) => String(n).padStart(2, '0');
  return digits(Math.floor(minutes / 60)) + ':' + digits(minutes % 60);
}

export function inNotificationHours(now: number, start: number, end: number) {
  const date = new Date(now);
  const minute = (date.getUTCHours() + 7) % 24 * 60 + date.getUTCMinutes();
  return start === end || (start < end ? minute >= start && minute < end : minute >= start || minute < end);
}

export function thresholdInBaht(value: number) {
  return Number.isInteger(value) && value >= 1 && value <= 9999 ? value : 25;
}

// Thailand stays at UTC+7, including when the student changes their phone's time zone.
export function inSchoolHours(now: number) {
  const hour = (new Date(now).getUTCHours() + 7) % 24;
  return hour >= 7 && hour < 16;
}

export function shouldFetch(source: 'foreground' | 'background', minutes: number, last: number | null, now: number) {
  if (source === 'background' && (!minutes || !inSchoolHours(now))) return false;
  // WorkManager already enforces the chosen interval. Avoid a second sign-in
  // right after a manual refresh, another worker or an app resume.
  const grace = source === 'background' && minutes === 1 ? 5000 : 1000;
  return !last || last > now || now - last >= FOREGROUND_INTERVAL - grace;
}

export type BalanceAlert = {
  kind: 'spending' | 'topup' | 'low' | 'test';
  title: string;
  body: string;
};

/** The portal exposes snapshots. Describe the net change since the last successful check. */
export function balanceAlert(previous: string | null, balance: string, prefs: WidgetPreferences): BalanceAlert | null {
  if (!prefs.notificationsOn) return null;
  const before = toSatang(previous);
  const after = toSatang(balance);
  if (before === null || after === null || before === after) return null;

  const difference = formatSatang(Math.abs(after - before));
  const remaining = 'คงเหลือ ' + formatSatang(after);
  const limit = thresholdInBaht(prefs.lowBalanceThreshold) * 100;
  // A purchase crossing the limit gets one combined alert. Re-arm after recovery.
  if (prefs.notifyLowBalance && before >= limit && after < limit) {
    const title = after < 2500 ? TOP_UP_LINES[Math.floor(Math.random() * TOP_UP_LINES.length)] : 'แวะเติมเงินก่อนมื้อถัดไปนะ';
    const detail = prefs.notifySpending ? 'ใช้ไป ' + difference : 'ต่ำกว่า ' + formatSatang(limit);
    return { kind: 'low', title, body: detail + '  •  ' + remaining };
  }
  if (after < before && prefs.notifySpending) {
    return { kind: 'spending', title: 'ใช้ไป ' + difference, body: remaining + ' ในบัตรโรงอาหาร' };
  }
  if (after > before && prefs.notifyTopUp) {
    return { kind: 'topup', title: 'เงินเข้าแล้ว!  +' + difference, body: remaining + '  •  พร้อมลุยมื้อถัดไป' };
  }
  return null;
}
