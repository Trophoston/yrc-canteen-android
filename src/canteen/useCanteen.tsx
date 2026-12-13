import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { publishWidgets } from '@/widget/publish';
import { FOREGROUND_INTERVAL } from './syncPolicy';
import {
  automaticSync, DEFAULT_PREFERENCES, loadCredentials, loadPreferencesWithDefaults,
  logout, persistCredentials, refreshWidgetState, scheduleSync, updateAppearance,
} from './service';
import { applyAppearance, DEFAULT_STATE, loadWidgetState as loadSnapshot, savePreferences } from './storage';
import type { WidgetPreferences } from './types';

export function useCanteen() {
  const [snapshot, setSnapshot] = useState(DEFAULT_STATE);
  const [prefs, setPrefs] = useState(DEFAULT_PREFERENCES);
  const [username, setUsername] = useState('');
  const [busy, setBusy] = useState<'loading' | 'login' | 'refresh' | 'logout' | null>('loading');
  const [error, setError] = useState('');
  const [logs, setLogs] = useState<string[]>([]);
  const log = useCallback((message: string) => {
    const time = new Date().toLocaleTimeString('th-TH');
    setLogs((current) => [time + '  ' + message, ...current].slice(0, 50));
  }, []);

  // Serialize writes so rapid swatch changes cannot overwrite one another or a new balance.
  const queue = useRef(Promise.resolve());
  const enqueue = useCallback((operation: () => Promise<void>) => {
    queue.current = queue.current.then(operation).catch(() => {
      setError('บันทึกข้อมูลไม่สำเร็จ กรุณาลองอีกครั้ง');
    });
    return queue.current;
  }, []);

  // The editor previews every tap immediately. Batch nearby changes into one
  // storage write and launcher redraw, flushing before account changes or sleep.
  const pending = useRef<Partial<WidgetPreferences> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const flush = useCallback(() => {
    clearTimeout(timer.current);
    const patch = pending.current;
    pending.current = null;
    if (patch) enqueue(async () => {
      // Only appearance fields are mirrored in WidgetState. A clock or
      // notification edit should not rasterize every widget on the launcher.
      if (Object.keys(patch).some(key => key in DEFAULT_STATE)) {
        await publishWidgets(await updateAppearance(patch));
      } else {
        await savePreferences(patch);
      }
    });
  }, [enqueue]);

  const change = useCallback((partial: Partial<WidgetPreferences>) => {
    setPrefs(current => ({ ...current, ...partial }));
    pending.current = { ...pending.current, ...partial };
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 140);
  }, [flush]);

  useEffect(() => {
    let mounted = true;
    enqueue(async () => {
      try {
        const [next, appearance, account] = await Promise.all([
          loadSnapshot(), loadPreferencesWithDefaults(),
          Platform.OS === 'web' ? null : loadCredentials(),
        ]);
        if (!mounted) return;
        setSnapshot(next);
        setPrefs(appearance);
        setUsername(account?.username ?? '');
        // Launchers can retain a bitmap from the previous APK until the next scheduled update.
        setBusy(null);
        await publishWidgets(applyAppearance(next, appearance));
      } catch {
        if (mounted) {
          setError('อ่านข้อมูลในเครื่องไม่สำเร็จ ลองเปิดแอปอีกครั้ง');
          setBusy(null);
        }
      }
    });
    // A refresh from the launcher may have changed the balance while the app was away.
    const subscription = AppState.addEventListener('change', (status) => {
      if (status !== 'active') return flush();
      enqueue(async () => {
        const next = await loadSnapshot();
        if (mounted) setSnapshot(next);
      });
    });
    return () => { mounted = false; subscription.remove(); flush(); };
  }, [enqueue, flush]);

  const loaded = busy !== 'loading';
  useEffect(() => {
    if (!loaded || Platform.OS !== 'android') return;
    scheduleSync(!!username, prefs.autoRefreshMinutes).catch(() => {
      setError('ตั้งเวลาเช็กยอดไม่ได้ ลองเลือกความถี่อีกครั้ง');
    });
  }, [loaded, username, prefs.autoRefreshMinutes]);

  useEffect(() => {
    if (!username || Platform.OS !== 'android') return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let generation = 0;
    const tick = async (id: number) => {
      const next = await automaticSync('foreground');
      if (id !== generation) return;
      if (next) setSnapshot(next);
      // Wait a full minute after completion, even when the portal responds slowly.
      timer = setTimeout(() => tick(id), FOREGROUND_INTERVAL);
    };
    function visibility(status: string) {
      generation++;
      clearTimeout(timer);
      if (status === 'active') void tick(generation);
    }
    const subscription = AppState.addEventListener('change', visibility);
    visibility(AppState.currentState);
    return () => { generation++; clearTimeout(timer); subscription.remove(); };
  }, [username]);

  async function sync(operation: 'login' | 'refresh' | 'logout', user = '', password = '') {
    if (busy) return false;
    flush();
    setBusy(operation);
    setError('');
    let success = false;
    await enqueue(async () => {
      if (operation !== 'refresh') setLogs([]);
      const next = operation === 'login'
        ? await persistCredentials({ username: user.trim(), password, userType: 'student' }, log)
        : operation === 'logout' ? await logout() : await refreshWidgetState(log);
      if (next.status === 'error') {
        setError(operation === 'login' ? 'เชื่อมต่อไม่สำเร็จ ตรวจสอบบัญชีโรงอาหารและอินเทอร์เน็ต แล้วลองอีกครั้ง' :
          'อัปเดตไม่สำเร็จ ตรวจสอบการเชื่อมต่อแล้วลองใหม่');
        return;
      }
      setSnapshot(next);
      if (operation === 'logout') {
        setUsername('');
        setPrefs(DEFAULT_PREFERENCES);
      } else if (operation === 'login') {
        setUsername(user.trim());
      }
      success = true;
    });
    setBusy(null);
    return success;
  }

  const state = useMemo(() => applyAppearance(snapshot, prefs), [snapshot, prefs]);
  return { state, prefs, username, busy, error, setError, logs, log, sync, change };
}
