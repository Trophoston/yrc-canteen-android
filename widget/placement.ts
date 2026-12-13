import AsyncStorage from '@react-native-async-storage/async-storage';
import type { WidgetInfo } from 'react-native-android-widget';

// A single row can be taller than two rows on another launcher. Measure the
// grid pitch at placement, including Android's default 8dp inset on either edge.
// Never store account data here. Each widget can live on a different grid.
const key = (id: number) => 'canteen.grid.' + id;
const inset = 16;

export async function rememberPlacement({ widgetName, widgetId, width, height }: WidgetInfo) {
  const [cols, rows] = widgetName.replace('Canteen', '').split('x').map(Number);
  const x = (width + inset) / cols;
  const y = (height + inset) / rows;
  if (x >= 50 && x <= 200 && y >= 55 && y <= 200) {
    await AsyncStorage.setItem(key(widgetId), [x, y].join(','));
  }
}

export async function forgetPlacement(id: number) {
  await AsyncStorage.removeItem(key(id));
}

function span(size: number, pitch: number) {
  const estimate = (size + inset) / pitch;
  // Older installs, rotated screens and launchers that report provisional
  // dimensions fall back to a layout based on the actual space available.
  return pitch > 0 && estimate >= 0.8 && Math.abs(estimate - Math.round(estimate)) < 0.22
    ? Math.round(estimate) : undefined;
}

export async function launcherBounds({ widgetId, width, height }: WidgetInfo) {
  const value = await AsyncStorage.getItem(key(widgetId)).catch(() => null);
  if (!value) return { width, height };
  const [x, y] = value.split(',').map(Number);
  return { width, height, rows: span(height, y), cols: span(width, x) };
}
