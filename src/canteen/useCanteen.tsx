import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { requestWidgetUpdate } from 'react-native-android-widget';
import HelloWidget from '@/widget/HelloWidget';
import {
  DEFAULT_PREFERENCES, WIDGET_NAMES, loadCredentials, loadPreferencesWithDefaults,
  loadWidgetState, logout, persistCredentials, refreshWidgetState, updateAppearance,
} from './service';
import { applyAppearance, DEFAULT_STATE } from './storage';
import type { WidgetPreferences, WidgetState } from './types';

async function publish(state: WidgetState) {
  if (Platform.OS !== 'android') return;
  await Promise.all(WIDGET_NAMES.map((widgetName) => requestWidgetUpdate({
    widgetName,
    renderWidget: ({ width, height }) => <HelloWidget state={state} width={width} height={height} />,
  }).catch((error) => console.warn('Widget update failed', widgetName, error))));
}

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

  useEffect(() => {
    let mounted = true;
    enqueue(async () => {
      try {
        const [next, appearance, account] = await Promise.all([
          loadWidgetState(), loadPreferencesWithDefaults(),
          Platform.OS === 'web' ? null : loadCredentials(),
        ]);
        if (!mounted) return;
        setSnapshot(next);
        setPrefs(appearance);
        setUsername(account?.username ?? '');
      } catch {
        if (mounted) setError('อ่านข้อมูลในเครื่องไม่สำเร็จ ลองเปิดแอปอีกครั้ง');
      } finally {
        if (mounted) setBusy(null);
      }
    });
    // A refresh from the launcher may have changed the balance while the app was away.
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') enqueue(async () => {
        const next = await loadWidgetState();
        if (mounted) setSnapshot(next);
      });
    });
    return () => { mounted = false; subscription.remove(); };
  }, [enqueue]);

  function change(partial: Partial<WidgetPreferences>) {
    setPrefs(current => ({ ...current, ...partial }));
    enqueue(async () => {
      const next = await updateAppearance(partial);
      setSnapshot(next);
      await publish(next);
    });
  }

  async function sync(operation: 'login' | 'refresh' | 'logout', user = '', password = '') {
    if (busy) return false;
    setBusy(operation);
    setError('');
    let success = false;
    await enqueue(async () => {
      if (operation !== 'refresh') setLogs([]);
      const next = operation === 'login'
        ? await persistCredentials({ username: user.trim(), password, userType: 'student' }, log)
        : operation === 'logout' ? await logout() : await refreshWidgetState(log);
      if (operation === 'login' && next.status === 'error') {
        setError('เชื่อมต่อไม่สำเร็จ ตรวจสอบบัญชีโรงอาหารและอินเทอร์เน็ต แล้วลองอีกครั้ง');
        return;
      }
      setSnapshot(next);
      if (operation === 'logout') {
        setUsername('');
        setPrefs(DEFAULT_PREFERENCES);
      } else if (operation === 'login') {
        setUsername(user.trim());
      }
      success = next.status !== 'error';
      await publish(next);
    });
    setBusy(null);
    return success;
  }

  const state = applyAppearance(snapshot, prefs);
  return { state, prefs, username, busy, error, setError, logs, log, sync, change };
}
