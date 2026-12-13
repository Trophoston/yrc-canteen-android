import { loadWidgetState, refreshWidgetState } from '@/src/canteen/service';
import type { WidgetState } from '@/src/canteen/types';
import { requestWidgetUpdateById, type WidgetTaskHandlerProps } from 'react-native-android-widget';
import HelloWidget, { NEXT_LUNCH, REFRESH_CLICK_ACTION } from './HelloWidget';
import { forgetPlacement, launcherBounds, rememberPlacement } from './placement';

export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  const { widgetName, widgetId } = props.widgetInfo;
  const render = (state: WidgetState, lunchIndex?: number) => requestWidgetUpdateById({
    widgetName, widgetId,
    renderWidget: async info => <HelloWidget state={state} lunchIndex={lunchIndex} {...await launcherBounds(info)} />,
  });
  switch (props.widgetAction) {
    case 'WIDGET_DELETED':
      await forgetPlacement(widgetId);
      return;
    case 'WIDGET_ADDED':
      await rememberPlacement(props.widgetInfo).catch(() => console.warn('Widget size unavailable'));
      await render(await loadWidgetState());
      return;
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED':
      // These redraws can happen at any hour. Only WorkManager schedules network checks.
      await render(await loadWidgetState());
      return;
    case 'WIDGET_CLICK': {
      const next = props.clickActionData?.next;
      if (props.clickAction === NEXT_LUNCH && typeof next === 'number' && Number.isInteger(next) && next >= 0) {
        await render(await loadWidgetState(), next);
      } else if (props.clickAction === REFRESH_CLICK_ACTION) {
        const cached = await loadWidgetState();
        if (!cached.balance) await render({ ...cached, status: 'loading', errorMessage: undefined });
        const result = await refreshWidgetState();
        // Successful sync already refreshed every instance, including this one.
        if (result.status !== 'ready') await render(cached.balance ? cached : result);
      }
    }
  }
}
