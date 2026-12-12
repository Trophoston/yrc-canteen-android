import { mascotSvg } from '@/assets/mascot';
import { WIDGET_REFRESH_ACTION } from '@/src/canteen/service';
import type {
  WidgetExtras,
  WidgetState,
  WidgetStatKey,
  WidgetTheme,
} from '@/src/canteen/types';
import React from 'react';
import { FlexWidget, SvgWidget, TextWidget, type HexColor } from 'react-native-android-widget';

export const REFRESH_CLICK_ACTION = WIDGET_REFRESH_ACTION;
const OPEN_APP_ACTION = 'OPEN_APP';

const INK = '#242323';
const CREAM = '#FFF9ED';
const CORAL = '#FF6957';
const GOLD = '#FFD36A';

function hexColor(input?: string | null): HexColor | null {
  const value = input?.trim().replace(/^#/, '');
  if (!value || !/^([\da-f]{3}|[\da-f]{6})$/i.test(value)) return null;
  const hex = value.length === 3 ? value.replace(/./g, '$&$&') : value;
  return `#${hex.toUpperCase()}`;
}

function channels(color: HexColor) {
  return [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
}

export function luminance(color: HexColor) {
  const [r, g, b] = channels(color).map((c) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function tint(surface: HexColor, end: number): HexColor {
  const rgb = channels(surface).map((v) => Math.round(v + (end - v) * 0.19));
  return `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/** The app's color picker and the launcher use the same automatic ink. */
export function buildPalette(theme: WidgetTheme, bg?: string | null, text?: string | null) {
  const surface = hexColor(bg) ?? (theme === 'dark' ? INK : CORAL);
  const lightness = luminance(surface);
  // On midtones, use pure black or white to keep normal text at 4.5:1.
  const dark = lightness < 0.18;
  const automatic = dark
    ? (lightness >= 0.17 ? '#FFFFFF' : CREAM)
    : (lightness > 0.26 ? INK : '#000000');
  const ink: HexColor = hexColor(text) ?? automatic;
  const panel: HexColor = surface === CORAL ? '#FF907F' : surface === INK ? '#393737' :
    tint(surface, luminance(ink) > lightness ? 0 : 255);
  return { surface, ink, panel, button: dark ? GOLD : INK, arrow: dark ? INK : '#FFFFFF' } as const;
}

const STAT_LABEL: Record<WidgetStatKey, string> = {
  today: 'ใช้วันนี้',
  income: 'รายรับ',
  count: 'รายการวันนี้',
  biggest: 'จ่ายสูงสุด',
  last: 'ล่าสุด',
};

function statValue(key: WidgetStatKey, extras?: WidgetExtras | null): string | null {
  if (!extras) return null;
  switch (key) {
    case 'today':
      return extras.todaySpent;
    case 'income':
      return extras.income;
    case 'count':
      return extras.transactionCount ? `${extras.transactionCount} ครั้ง` : null;
    case 'biggest':
      return extras.biggestExpense;
    case 'last': {
      const transaction = extras.lastTransaction;
      if (!transaction) return null;
      return transaction.time ? `${transaction.amount} · ${transaction.time}` : transaction.amount;
    }
  }
}

function formatUpdated(timestamp: number | null): string {
  if (!timestamp) return 'ยังไม่ได้อัปเดต';
  const date = new Date(timestamp);
  const two = (n: number) => String(n).padStart(2, '0');
  const time = `${two(date.getHours())}:${two(date.getMinutes())}`;
  return date.toDateString() === new Date().toDateString()
    ? `อัปเดต ${time}`
    : `${two(date.getDate())}/${two(date.getMonth() + 1)} · ${time}`;
}

function refreshSvg(color: HexColor): string {
  return `<svg viewBox="0 0 24 24" width="24" height="24" xmlns="http://www.w3.org/2000/svg">
    <path d="M20 10A8.2 8.2 0 1 0 19.7 15M20 4v6h-6" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  </svg>`;
}

interface HelloWidgetProps {
  state: WidgetState;
  width?: number;
  height?: number;
}

export default function HelloWidget({ state, width = 320, height = 140 }: HelloWidgetProps) {
  const palette = buildPalette(state.theme, state.backgroundColor, state.textColor);
  const scale = state.fontSize === 'large' ? 1.14 : state.fontSize === 'small' ? 0.9 : 1;
  const fs = (size: number) => Math.round(size * scale);
  const system = state.font === 'system';
  const normal = { fontFamily: system ? undefined : 'LINESeedSansTH_A_Rg', color: palette.ink };
  const bold = {
    fontFamily: system ? undefined : 'LINESeedSansTH_Bd',
    fontWeight: 'bold',
    color: palette.ink,
  } as const;

  const loading = state.status === 'loading';
  const signedOut = state.status === 'idle' || state.errorMessage === 'ใส่บัญชีก่อนใช้งาน';
  const balanceText = state.status === 'ready' ? state.balance : null;
  const ready = !!balanceText;
  const prompt = loading ? 'กำลังอัปเดต' : signedOut ? 'เข้าสู่ระบบ' : 'อัปเดตไม่สำเร็จ';
  const hint = loading ? 'รอสักครู่' : signedOut ? 'แตะเพื่อเปิดแอป' : 'แตะรีเฟรชเพื่อลองอีกครั้ง';
  const amount = balanceText || prompt;
  const showPet = ready && (state.showPet ?? true);
  const updated = formatUpdated(state.lastUpdatedAt);

  // Avoid calling yesterday's spending "today" when Android skipped a scheduled refresh.
  const current = state.lastUpdatedAt && new Date(state.lastUpdatedAt).toDateString() === new Date().toDateString();
  const stats = ready && current && (state.showExtras ?? true)
    ? (state.visibleStats ?? ['today', 'last'])
        .map((key) => ({ label: STAT_LABEL[key], value: statValue(key, state.extras) }))
        .filter((stat): stat is { label: string; value: string } => !!stat.value)
        .slice(0, 2)
    : [];
  const firstStat = stats.length ? `${stats[0].label} ${stats[0].value}` : null;

  const short = height < 108;
  const wide = width >= 245;
  const showPanels = wide && height >= 180 && stats.length > 0;
  const padX = wide ? 16 : width < 140 ? 8 : 11;
  const padY = short ? 0 : height < 135 ? 5 : height < 200 ? 8 : 10;
  const innerWidth = Math.floor(width - 2 * padX);
  const surface = {
    height: 'match_parent',
    width: 'match_parent',
    backgroundColor: palette.surface,
    overflow: 'hidden',
    borderRadius: short ? 21 : wide ? 28 : 24,
    paddingHorizontal: padX,
    paddingVertical: padY,
  } as const;

  // The refresh hit area must not share an OPEN_APP ancestor. Increase the
  // touch target independently of the visible disc when the cell has room.
  const target = Math.min(height, wide ? (height < 135 ? 38 : 44) : width < 140 ? 30 : 36);
  const disc = target - 6;
  const refresh = (
    <FlexWidget
      clickAction={REFRESH_CLICK_ACTION}
      style={{ width: target, height: target, alignItems: 'center', justifyContent: 'center' }}
    >
      <FlexWidget style={{
        width: disc, height: disc, borderRadius: disc, backgroundColor: palette.button,
        alignItems: 'center', justifyContent: 'center',
      }}>
        <SvgWidget svg={refreshSvg(palette.arrow)} style={{ width: disc * 0.56, height: disc * 0.56 }} />
      </FlexWidget>
    </FlexWidget>
  );
  const pet = (size: number) => (
    <SvgWidget
      svg={mascotSvg(state.balance, !!current && !!state.extras?.spentToday)}
      style={{ width: size, height: size }}
    />
  );
  const brand = (size: number) => (
    <TextWidget
      text="YRC CANTEEN"
      style={{
        fontFamily: 'BarlowCondensed-SemiBold',
        fontSize: fs(size),
        color: palette.ink,
        width: 'match_parent',
        adjustsFontSizeToFit: true,
      }}
      maxLines={1}
    />
  );

  // LINE Seed includes tall Thai marks. Reserve the full line box; Android's
  // text autosizing then handles variable-length amounts and system scaling.
  const balance = (w: number, h: number, cap: number) => {
    const fit = Math.min(h / 1.6, w / (amount.length * 0.56));
    const size = Math.max(12, Math.floor(Math.min(ready ? cap : 21, fit) * scale));
    return (
      <TextWidget
        text={amount}
        style={{
          ...bold,
          width: 'match_parent',
          fontSize: size,
          letterSpacing: ready ? -size * 0.035 : 0,
          adjustsFontSizeToFit: true,
        }}
        maxLines={1}
      />
    );
  };

  if (short) {
    // Even at the 40dp launcher minimum the amount and refresh stay on one row.
    const hasBrand = height >= 54;
    const titleSize = wide ? 16 : 13;
    const remaining = innerWidth - target;
    const petSize = showPet && remaining >= 82
      ? Math.min(Math.floor(remaining * 0.29), Math.floor(height - 8), 74)
      : 0;
    const textWidth = remaining - petSize - 3;
    const showInfo = height >= 98;
    const lineHeight = height - 8 - (hasBrand ? fs(titleSize) * 1.3 : 0) - (showInfo ? fs(11) * 1.6 : 0);
    return (
      <FlexWidget style={{ ...surface, flexDirection: 'row', alignItems: 'center' }}>
        <FlexWidget
          clickAction={OPEN_APP_ACTION}
          style={{ flex: 1, width: 0, height: 'match_parent', flexDirection: 'row', alignItems: 'center' }}
        >
          <FlexWidget style={{ flex: 1, width: 0, justifyContent: 'center' }}>
            {hasBrand ? brand(titleSize) : null}
            {balance(textWidth, lineHeight, wide ? 36 : 28)}
            {showInfo ? (
              <TextWidget
                text={ready ? firstStat ?? updated : hint}
                style={{ ...normal, width: 'match_parent', fontSize: fs(11), adjustsFontSizeToFit: true }}
                maxLines={1}
              />
            ) : null}
          </FlexWidget>
          {petSize ? pet(petSize) : null}
        </FlexWidget>
        {refresh}
      </FlexWidget>
    );
  }

  const compact = height < 200;
  const panelHeight = compact ? 48 : 56;
  const panelGap = compact ? 4 : 7;
  const footerPet = showPet && !wide ? Math.min(52, Math.floor(height * 0.28)) : 0;
  const footerHeight = Math.max(footerPet, compact ? 22 : 26);
  const heroHeight = height - 2 * padY - target - footerHeight - (showPanels ? panelHeight + panelGap : 0);
  const heroPet = showPet && wide
    ? Math.min(Math.floor(heroHeight), Math.floor(innerWidth * 0.32), 120)
    : 0;
  const owner = state.ownerName || 'บัญชีโรงอาหาร';
  const footer = !ready ? hint : showPanels ? owner : firstStat ?? (wide ? owner : updated);

  return (
    <FlexWidget style={surface}>
      <FlexWidget style={{ width: 'match_parent', height: target, flexDirection: 'row', alignItems: 'center' }}>
        <FlexWidget
          clickAction={OPEN_APP_ACTION}
          style={{ flex: 1, width: 0, height: 'match_parent', justifyContent: 'center' }}
        >
          {brand(wide ? 19 : 16)}
        </FlexWidget>
        {refresh}
      </FlexWidget>
      <FlexWidget
        clickAction={OPEN_APP_ACTION}
        style={{ flex: 1, height: 0, width: 'match_parent', flexDirection: 'row', alignItems: 'center' }}
      >
        <FlexWidget style={{ flex: 1, width: 0, justifyContent: 'center' }}>
          {balance(innerWidth - heroPet - 3, heroHeight, wide ? 68 : 42)}
        </FlexWidget>
        {heroPet ? pet(heroPet) : null}
      </FlexWidget>
      {showPanels ? (
        <FlexWidget
          clickAction={OPEN_APP_ACTION}
          style={{ width: 'match_parent', flexDirection: 'row', height: panelHeight, flexGap: 7, marginBottom: panelGap }}
        >
          {stats.map(({ label, value }) => (
            <FlexWidget
              key={label}
              style={{
                width: 0, flex: 1, height: 'match_parent', backgroundColor: palette.panel,
                borderRadius: 16, paddingHorizontal: 11, justifyContent: 'center',
              }}
            >
              <TextWidget
                text={label}
                style={{ ...normal, width: 'match_parent', fontSize: fs(11), adjustsFontSizeToFit: true }}
                maxLines={1}
              />
              <TextWidget
                text={value}
                style={{ ...bold, width: 'match_parent', fontSize: fs(compact ? 14 : 16), adjustsFontSizeToFit: true }}
                maxLines={1}
              />
            </FlexWidget>
          ))}
        </FlexWidget>
      ) : null}
      <FlexWidget
        clickAction={OPEN_APP_ACTION}
        style={{ width: 'match_parent', height: footerHeight, flexDirection: 'row', alignItems: 'center', flexGap: 6 }}
      >
        <FlexWidget style={{ flex: 1, width: 0, justifyContent: 'center' }}>
          <TextWidget
            text={footer}
            style={{
              ...normal, fontSize: fs(13), width: 'match_parent',
              adjustsFontSizeToFit: footer !== owner,
            }}
            maxLines={1}
            truncate="END"
          />
        </FlexWidget>
        {wide && ready ? (
          <TextWidget
            text={updated}
            style={{ ...normal, fontSize: fs(12), adjustsFontSizeToFit: true }}
            maxLines={1}
          />
        ) : null}
        {footerPet ? pet(footerPet) : null}
      </FlexWidget>
    </FlexWidget>
  );
}
