// Regenerate all Android launcher previews: node scripts/generate-widget-previews.js
/* global __dirname */
const fs = require('fs');
const path = require('path');
const { Resvg } = require('@resvg/resvg-js');
const { mascotSvg } = require('../assets/mascot');

const assets = path.join(__dirname, '..', 'assets');
const fonts = ['BarlowCondensed-SemiBold', 'LINESeedSansTH_A_Rg', 'LINESeedSansTH_Bd'];
const fontFiles = fonts.map((name) => path.join(assets, 'font', `${name}.ttf`));
const ink = '#242323';
const cream = '#FFF9ED';
const amount = '฿295.00';
const illustration = mascotSvg(amount, true).replace(/<svg[^>]*>|<\/svg>/g, '');

function pet(x, y, size) {
  return `<g transform="translate(${x} ${y}) scale(${size / 100})">${illustration}</g>`;
}

function refresh(x, y, radius) {
  return `<g transform="translate(${x} ${y})">
    <circle r="${radius}" fill="${ink}"/>
    <g transform="scale(${radius * 1.12 / 24}) translate(-12 -12)">
      <path d="M20 10A8.2 8.2 0 1 0 19.7 15M20 4v6h-6" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    </g>
  </g>`;
}

function text(x, y, size, content, weight = 400, color = ink, align = 'start') {
  const family = weight === 600 ? 'Barlow Condensed' : weight === 700 ? 'LINE Seed Sans TH' : 'LINE Seed Sans TH App';
  const tracking = content === amount ? -size * 0.035 : 0;
  return `<text x="${x}" y="${y}" font-family="${family}" font-size="${size}" font-weight="${weight}" letter-spacing="${tracking}" text-anchor="${align}" fill="${color}">${content}</text>`;
}

function panel(x, y, width, height, radius, color = ink) {
  return `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${radius}" fill="${color}"/>`;
}

function brand(x, y, width, height, size) {
  return panel(x, y, width, height, height / 2, cream) +
    text(x + width / 2, y + height / 2 + size * 0.35, size, 'YRC CANTEEN', 600, ink, 'middle');
}

function mark(x, y, recent = false) {
  const path = recent ? 'M12 5a7 7 0 1 0 .01 0M12 8v4l3 2' : 'M7 7l10 10m-10 0h10V7';
  return `<g transform="translate(${x} ${y})">
    <circle cx="12" cy="12" r="12" fill="${recent ? '#BEF3FA' : '#FFD36A'}"/>
    <path d="${path}" fill="none" stroke="${ink}" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"/>
  </g>`;
}

function write(name, width, height, radius, ...elements) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    ${panel(0, 0, width, height, radius, '#FF6957')}
    ${elements.join('\n')}
  </svg>`;
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: width * 3 },
    font: { fontFiles, loadSystemFonts: false },
  });
  const out = path.join(assets, 'images', `widget-preview-${name}.png`);
  fs.writeFileSync(out, resvg.render().asPng());
  console.log(`Wrote ${out}`);
}

write('2x1', 166, 76, 23,
  brand(11, 13, 70, 19, 12), text(11, 57, 19, amount, 700),
  pet(86, 21, 34), refresh(138, 38, 14));

write('4x1', 340, 72, 25,
  brand(14, 9, 80, 20, 13), text(14, 59, 29, amount, 700),
  pet(136, 8, 55), panel(198, 10, 84, 52, 18),
  text(240, 30, 11, 'ใช้วันนี้', 400, cream, 'middle'),
  text(240, 51, 16, '฿65.00', 700, cream, 'middle'), refresh(307, 36, 16));

write('2x2', 166, 166, 26,
  brand(11, 13, 86, 23, 14), refresh(137, 25, 15),
  text(11, 84, 35, amount, 700), panel(7, 103, 152, 56, 19),
  text(18, 124, 11, 'ใช้วันนี้', 400, cream), text(18, 146, 17, '฿65.00', 700, cream), pet(101, 106, 50));

write('4x2', 340, 148, 28,
  brand(14, 14, 92, 24, 15), text(115, 31, 13, 'ยอดคงเหลือ', 700), refresh(306, 26, 17),
  text(14, 92, 38, amount, 700), pet(264, 46, 61),
  panel(7, 107, 326, 34, 17), mark(18, 112), text(48, 129, 13, 'ใช้วันนี้', 400, cream),
  text(320, 129, 15, '฿65.00', 700, cream, 'end'));

write('4x3', 340, 220, 28,
  brand(14, 14, 92, 24, 15), text(115, 31, 13, 'ยอดคงเหลือ', 700), refresh(306, 26, 17),
  text(14, 122, 56, amount, 700), pet(230, 54, 96),
  panel(7, 157, 326, 56, 20), mark(18, 173), mark(173, 173, true),
  text(48, 178, 11, 'ใช้วันนี้', 400, cream), text(48, 200, 16, '฿65.00', 700, cream),
  text(203, 178, 11, 'ล่าสุด', 400, cream), text(203, 200, 15, '-฿25.00', 700, cream));

write('3x4', 245, 300, 28,
  brand(14, 14, 92, 24, 15), text(115, 31, 13, 'ยอดคงเหลือ', 700), refresh(211, 26, 17),
  pet(77, 45, 91), text(122.5, 194, 49, amount, 700, ink, 'middle'),
  panel(7, 219, 231, 74, 20), mark(18, 226), mark(18, 262, true),
  text(49, 243, 12, 'ใช้วันนี้', 400, cream), text(226, 244, 15, '฿65.00', 700, cream, 'end'),
  text(49, 279, 12, 'ล่าสุด', 400, cream), text(226, 280, 15, '-฿25.00', 700, cream, 'end'));
