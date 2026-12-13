import type { WidgetState } from '@/src/canteen/types';
import { Platform } from 'react-native';
import { AndroidWidget } from 'react-native-android-widget/src/AndroidWidget';
import { buildWidgetTree } from 'react-native-android-widget/src/api/build-widget-tree';
import HelloWidget from './HelloWidget';
import { launcherBounds } from './placement';

const providers = ['Canteen2x1', 'Canteen4x1', 'Canteen4x2', 'Canteen4x3', 'Canteen2x2', 'Canteen3x4'];

// Finish every asynchronous bounds lookup before the headless worker exits.
export async function publishWidgets(state: WidgetState) {
  if (Platform.OS !== 'android') return;
  await Promise.all(providers.map(async name => {
    try {
      const widgets = await AndroidWidget.getWidgetInfo(name);
      await Promise.all(widgets.map(async info => {
        const bounds = await launcherBounds(info);
        const tree = buildWidgetTree(<HelloWidget state={state} {...bounds} />);
        AndroidWidget.drawWidgetById(tree, name, info.widgetId);
      }));
    } catch {
      console.warn('Widget update failed', name);
    }
  }));
}
