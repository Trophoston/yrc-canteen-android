import { mascotSvg } from '@/assets/mascot';
import { LUNCH_LINES, TOP_UP_LINES } from '@/assets/lunch-lines';
import { toSatang } from '@/src/canteen/money';
import type {
  WidgetExtras,
  WidgetState,
  WidgetStatKey,
  WidgetTheme,
} from '@/src/canteen/types';
import React from 'react';
import { FlexWidget, SvgWidget, TextWidget, type HexColor } from 'react-native-android-widget';

export const REFRESH_CLICK_ACTION = 'canteen.widget.refresh';
export const NEXT_LUNCH = 'canteen.widget.lunch';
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
    case 'last':
      return extras.lastTransaction?.amount ?? null;
  }
}

const shuffleIcon = `<svg viewBox="0 0 24 24" width="24" height="24" xmlns="http://www.w3.org/2000/svg">
  <circle cx="12" cy="12" r="12" fill="${GOLD}"/>
  <path d="M5 8h2c4 0 5 8 9 8h2m-2-2 2 2-2 2M5 16h2c1 0 2-.6 3-2m3-4c1-1.5 2-2 3-2h2m-2-2 2 2-2 2"
    fill="none" stroke="${INK}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

function refreshSvg(color: HexColor): string {
  return `<svg viewBox="0 0 24 24" width="24" height="24" xmlns="http://www.w3.org/2000/svg">
    <path d="M20 10A8.2 8.2 0 1 0 19.7 15M20 4v6h-6" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  </svg>`;
}

function statIcon(key: WidgetStatKey) {
  const paths: Record<WidgetStatKey, string> = {
    today: 'M7 7l10 10m-10 0h10V7',
    last: 'M12 5a7 7 0 1 0 .01 0M12 8v4l3 2',
    count: 'M10 5L7 19M17 5l-3 14M6 9h13M5 15h13',
    biggest: 'M5 17h14M7 13v-2m5 2V8m5 5V5',
    income: 'M12 5v14M5 12h14',
  };
  return `<svg viewBox="0 0 24 24" width="24" height="24" xmlns="http://www.w3.org/2000/svg">
    <circle cx="12" cy="12" r="12" fill="${key === 'last' || key === 'count' ? '#BEF3FA' : GOLD}"/>
    <path d="${paths[key]}" fill="none" stroke="${INK}" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"/>
  </svg>`;
}

/** Use actual launcher bounds for both resized instances and the in-app simulator. */
export function getWidgetLayout(state: WidgetState, width: number, height: number, rows?: number, cols?: number) {
  const short = height < 108 || (rows === 1 && height < 185);
  const wide = width >= 245 && cols !== 2;
  const allowDetails = !short && (rows === undefined || rows >= 3);
  const portrait = allowDetails && width >= 175 && height >= 225 &&
    (cols && rows ? rows > cols : height >= width * 1.05);
  const statCapacity: 0 | 1 | 2 = portrait || (allowDetails && wide && height >= 180)
    ? 2
    : !short || (width >= 300 && height >= 60) ? 1 : 0;
  // Avoid calling yesterday's spending "today" if Android skipped a scheduled refresh.
  const current = !!state.lastUpdatedAt && new Date(state.lastUpdatedAt).toDateString() === new Date().toDateString();
  const stats = state.status === 'ready' && state.balance && current && (state.showExtras ?? true)
    ? (state.visibleStats ?? ['today', 'last'])
        .map((key) => ({ key, label: STAT_LABEL[key], value: statValue(key, state.extras) }))
        .filter((stat): stat is { key: WidgetStatKey; label: string; value: string } => !!stat.value)
        .slice(0, statCapacity)
    : [];
  const canShowPhrases = !short || (width >= 280 && height >= 58);
  return { short, wide, portrait, statCapacity, current, stats, canShowPhrases };
}

interface HelloWidgetProps {
  state: WidgetState;
  width?: number;
  height?: number;
  rows?: number;
  cols?: number;
  lunchIndex?: number;
}

export default function HelloWidget({ state, width = 320, height = 140, rows, cols, lunchIndex }: HelloWidgetProps) {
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
  const showPet = state.showPet ?? true;
  const showPhrases = state.showPhrases ?? true;

  const { short, wide, portrait, statCapacity, current, stats, canShowPhrases } = getWidgetLayout(state, width, height, rows, cols);
  const compact = width < 140;
  const pad = wide || portrait ? 14 : compact ? 8 : 11;
  const top = short ? 0 : height < 140 ? 4 : 6;
  const target = Math.min(height, wide || portrait ? (height < 140 ? 38 : 40) : compact ? 30 : 36);
  const disc = target - 6;
  const radius = short ? 23 : compact ? 21 : 28;
  const surface = {
    height: 'match_parent', width: 'match_parent', overflow: 'hidden',
    backgroundColor: palette.surface, borderRadius: radius, paddingTop: top,
  } as const;
  const tray = palette.button === GOLD ? '#393737' : INK;
  const heroFont = { ...normal, color: CREAM } as const;
  const valueFont = { ...bold, color: CREAM } as const;
  const row = { flexDirection: 'row', alignItems: 'center' } as const;
  const fill = { width: 0, flex: 1, justifyContent: 'center' } as const;

  // Keep the larger refresh hit area independent from the open-app action.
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
  const pet = (size: number) => size > 0 ? (
    <SvgWidget
      svg={mascotSvg(state.balance, !ready || (current && !!state.extras?.spentToday))}
      style={{ width: size, height: size }}
    />
  ) : null;
  const brand = (available: number) => {
    const badgeWidth = Math.min(available, short ? (wide ? 80 : 70) : wide || portrait ? 92 : 86);
    const badgeHeight = short ? 19 : compact ? 20 : 24;
    return (
      <FlexWidget style={{
        width: badgeWidth, height: badgeHeight, borderRadius: badgeHeight / 2,
        backgroundColor: CREAM, paddingHorizontal: 5, justifyContent: 'center',
      }}>
        <TextWidget text="YRC CANTEEN" maxLines={1} style={{
          fontFamily: 'BarlowCondensed-SemiBold', fontSize: short ? (wide ? 13 : 12) : 15,
          textAlign: 'center', color: INK, width: 'match_parent', adjustsFontSizeToFit: true,
        }} />
      </FlexWidget>
    );
  };
  // LINE Seed needs the full line box for Thai marks and the baht symbol.
  const balance = (w: number, h: number, cap: number) => {
    const fit = Math.min(h / 1.6, w / (amount.length * 0.54));
    const size = Math.max(12, Math.floor(Math.min(ready ? cap : 21, fit) * scale));
    return (
      <TextWidget
        text={amount}
        style={{
          ...bold, width: 'match_parent', fontSize: size,
          textAlign: portrait ? 'center' : 'left',
          letterSpacing: ready ? -size * 0.035 : 0, adjustsFontSizeToFit: true,
        }}
        maxLines={1}
      />
    );
  };
  const statText = (label: string, value: string, size: number, centered = false) => {
    const fit = {
      width: 'match_parent', adjustsFontSizeToFit: true, textAlign: centered ? 'center' : 'left',
    } as const;
    return (
      <FlexWidget style={{ width: 'match_parent', justifyContent: 'center' }}>
        <TextWidget text={label} maxLines={1} style={{ ...heroFont, ...fit, fontSize: fs(11) }} />
        <TextWidget text={value} maxLines={1} style={{ ...valueFont, ...fit, fontSize: fs(size) }} />
      </FlexWidget>
    );
  };

  // Rotate on regular redraws. A tap advances just this widget, offline.
  const satang = toSatang(balanceText);
  const phrases = satang !== null && satang < 2500 ? TOP_UP_LINES : LUNCH_LINES;
  const index = (lunchIndex ?? Math.floor(Date.now() / 3600000)) % phrases.length;
  const lunchAction = { clickAction: NEXT_LUNCH, clickActionData: { next: (index + 1) % phrases.length } };
  const suggestion = (lines: number, size: number, icon: number) => (
    <FlexWidget style={{ ...row, width: 'match_parent', height: 'match_parent', flexGap: 6 }}>
      <FlexWidget style={fill}>
        <TextWidget text={phrases[index]} maxLines={lines} style={{
          ...valueFont, width: 'match_parent', fontSize: fs(size), textAlign: 'center', adjustsFontSizeToFit: true,
        }} />
      </FlexWidget>
      {icon ? <SvgWidget svg={shuffleIcon} style={{ width: icon, height: icon }} /> : null}
    </FlexWidget>
  );

  if (short) {
    const hasBrand = height >= 56;
    const stat = stats[0];
    const showLunch = showPhrases && !stat && canShowPhrases;
    const statWidth = stat ? Math.min(108, Math.floor(width * 0.25))
      : showLunch ? Math.min(180, Math.floor(width * 0.38)) : 0;
    const remaining = width - 2 * pad - target - (statWidth ? statWidth + 14 : 0);
    const petSize = showPet && remaining >= 82
      ? Math.min(Math.floor(remaining * 0.31), Math.floor(height - 11), 68)
      : 0;
    const textWidth = remaining - petSize - 2;
    return (
      <FlexWidget style={{ ...surface, ...row, paddingHorizontal: pad }}>
        <FlexWidget clickAction={OPEN_APP_ACTION} style={{ ...row, flex: 1, width: 0, height: 'match_parent' }}>
          <FlexWidget style={fill}>
            {hasBrand ? brand(textWidth) : null}
            {balance(textWidth, height - (hasBrand ? 25 : 7), wide ? 36 : 26)}
          </FlexWidget>
          {pet(petSize)}
          {stat ? (
            <FlexWidget style={{
              width: statWidth, height: Math.min(54, height - 14), marginHorizontal: 7,
              backgroundColor: tray, borderRadius: 18, justifyContent: 'center', paddingHorizontal: 5,
            }}>
              {statText(stat.label, stat.value, 16, true)}
            </FlexWidget>
          ) : null}
        </FlexWidget>
        {showLunch ? (
          <FlexWidget {...lunchAction} style={{
            width: statWidth, height: Math.min(60, height - 10), marginHorizontal: 7,
            backgroundColor: tray, borderRadius: 18, paddingHorizontal: 7,
          }}>
            {suggestion(2, 12, width >= 340 ? 18 : 0)}
          </FlexWidget>
        ) : null}
        {refresh}
      </FlexWidget>
    );
  }

  const detailed = statCapacity === 2;
  const square = !wide && !portrait;
  const inset = compact ? 5 : 7;
  const first = stats[0];
  const trayHeight = !first && !showPhrases ? 0
    : !first ? (height < 135 ? 34 : detailed ? 60 : 46)
    : portrait ? stats.length * (height < 260 ? 32 : 37)
    : square || detailed ? (height < 140 ? 38 : height < 200 && detailed ? 47 : 56)
    : height < 135 ? 26 : 34;
  const heroHeight = Math.floor(height - top - target - (trayHeight ? inset + trayHeight : 0));
  const innerWidth = width - pad * 2;
  const petSize = !showPet || (square && (trayHeight > 0 || compact)) ? 0 : portrait
    ? Math.min(Math.floor(heroHeight * 0.53), Math.floor(width * 0.55), 130)
    : Math.min(heroHeight, Math.floor(innerWidth * 0.31), 120);
  const headerWidth = innerWidth - target;

  // The same selection becomes one-line copy, two columns or two stacked
  // rows. The extra information never takes the balance's last line of space.
  const trayContent = !trayHeight ? null
    : !first ? suggestion(square || portrait ? 2 : 1, detailed ? 16 : 13, compact ? 0 : square ? 18 : 24)
    : detailed ? stats.map(({ key, label, value }) => (
    <FlexWidget key={key} style={{
      ...row, flex: 1, flexGap: 6,
      width: portrait ? 'match_parent' : 0,
      height: portrait ? 0 : 'match_parent',
    }}>
      {width >= (portrait ? 205 : 300) ? (
        <SvgWidget svg={statIcon(key)} style={{ width: 24, height: 24 }} />
      ) : null}
      {portrait ? (
        <FlexWidget style={{ ...row, flex: 1, width: 0, flexGap: 6 }}>
          <TextWidget text={label} maxLines={1} style={{ ...heroFont, fontSize: fs(12) }} />
          <FlexWidget style={fill}>
            <TextWidget text={value} maxLines={1} style={{
              ...valueFont, width: 'match_parent', fontSize: fs(15), adjustsFontSizeToFit: true, textAlign: 'right',
            }} />
          </FlexWidget>
        </FlexWidget>
      ) : (
        <FlexWidget style={fill}>{statText(label, value, key === 'last' ? 15 : 16)}</FlexWidget>
      )}
    </FlexWidget>
  )) : square ? (
    <FlexWidget style={{ ...row, width: 'match_parent', flexGap: 4 }}>
      <FlexWidget style={fill}>
        {statText(first.label, first.value, compact ? 13 : 17)}
      </FlexWidget>
      {showPet ? pet(trayHeight - 6) : null}
    </FlexWidget>
  ) : (
    <FlexWidget style={{ ...row, width: 'match_parent', flexGap: 6 }}>
      <SvgWidget svg={statIcon(first.key)} style={{ width: 20, height: 20 }} />
      <FlexWidget style={fill}>
        <TextWidget text={first.label} maxLines={1} style={{
          ...heroFont, width: 'match_parent', fontSize: fs(13), adjustsFontSizeToFit: true,
        }} />
      </FlexWidget>
      <TextWidget text={first.value} maxLines={1} style={{ ...valueFont, fontSize: fs(15), adjustsFontSizeToFit: true }} />
    </FlexWidget>
  );

  return (
    <FlexWidget style={surface}>
      <FlexWidget style={{ ...row, width: 'match_parent', paddingHorizontal: pad, height: target }}>
        <FlexWidget clickAction={OPEN_APP_ACTION} style={{
          ...row, flex: 1, width: 0, height: 'match_parent', flexGap: 9,
        }}>
          {brand(headerWidth)}
          {headerWidth >= 168 && ready ? (
            <FlexWidget style={fill}>
              <TextWidget text="ยอดคงเหลือ" maxLines={1} style={{
                ...bold, fontSize: fs(13), width: 'match_parent', adjustsFontSizeToFit: true,
              }} />
            </FlexWidget>
          ) : null}
        </FlexWidget>
        {refresh}
      </FlexWidget>
      <FlexWidget
        clickAction={OPEN_APP_ACTION}
        style={{
          height: 0, flex: 1, width: 'match_parent', paddingHorizontal: pad, alignItems: 'center',
          flexDirection: portrait ? 'column' : 'row', justifyContent: 'center',
        }}
      >
        {portrait ? pet(petSize) : null}
        <FlexWidget style={portrait ? { width: 'match_parent', justifyContent: 'center' } : fill}>
          {balance(innerWidth - (portrait ? 0 : petSize), heroHeight - (portrait ? petSize : 0), 68)}
          {!ready && heroHeight >= 60 ? (
            <TextWidget text={hint} maxLines={1} style={{
              ...normal, width: 'match_parent', textAlign: portrait ? 'center' : 'left',
              fontSize: fs(12), adjustsFontSizeToFit: true,
            }} />
          ) : null}
        </FlexWidget>
        {!portrait ? pet(petSize) : null}
      </FlexWidget>
      {trayContent && <FlexWidget
        {...(first ? { clickAction: OPEN_APP_ACTION } : lunchAction)}
        style={{
          width: 'match_parent', height: trayHeight, marginHorizontal: inset, marginBottom: inset,
          paddingHorizontal: compact ? 7 : 11, borderRadius: radius - inset, backgroundColor: tray,
          flexDirection: portrait ? 'column' : 'row', alignItems: 'center', justifyContent: 'center',
        }}
      >
        {trayContent}
      </FlexWidget>}
    </FlexWidget>
  );
}
