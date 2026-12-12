// Regenerate the five Android launcher previews: node scripts/generate-widget-previews.js
/* global __dirname */
const fs = require('fs');
const path = require('path');
const { Resvg } = require('@resvg/resvg-js');
const { mascotSvg } = require('../assets/mascot');

const assets = path.join(__dirname, '..', 'assets');
const fonts = ['BarlowCondensed-SemiBold', 'LINESeedSansTH_A_Rg', 'LINESeedSansTH_Bd'];
const fontFiles = fonts.map((name) => path.join(assets, 'font', `${name}.ttf`));
const ink = '#242323';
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

function text(x, y, size, content, weight = 400, align = 'start') {
  const family = weight === 600 ? 'Barlow Condensed' : weight === 700 ? 'LINE Seed Sans TH' : 'LINE Seed Sans TH App';
  const tracking = content === amount ? -size * 0.035 : 0;
  return `<text x="${x}" y="${y}" font-family="${family}" font-size="${size}" font-weight="${weight}" letter-spacing="${tracking}" text-anchor="${align}" fill="${ink}">${content}</text>`;
}

function brand(x, y, size) {
  return text(x, y, size, 'YRC CANTEEN', 600);
}

function stat(x, label, value) {
  return `<rect x="${x}" y="121" width="150" height="56" rx="16" fill="#FF907F"/>
    ${text(x + 11, 141, 11, label)}
    ${text(x + 11, 163, 16, value, 700)}`;
}

function write(name, width, height, radius, ...elements) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <rect width="${width}" height="${height}" rx="${radius}" fill="#FF6957"/>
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

write('2x1', 166, 76, 21,
  brand(11, 28, 13), text(11, 53, 18, amount, 700),
  pet(88, 22, 31), refresh(137, 38, 15));

write('4x1', 340, 72, 21,
  brand(16, 21, 16), text(16, 56, 27, amount, 700),
  pet(222, 4, 64), refresh(305, 36, 16));

write('2x2', 166, 166, 24,
  brand(11, 32, 16), refresh(137, 26, 15),
  text(11, 91, 35, amount, 700),
  text(11, 140, 13, 'ใช้วันนี้ ฿65.00'), pet(109, 112, 46));

write('4x2', 340, 148, 28,
  brand(16, 37, 19), refresh(302, 30, 19),
  text(16, 100, 41, amount, 700), pet(258, 52, 66),
  text(16, 134, 13, 'ใช้วันนี้ ฿65.00'), text(324, 134, 12, 'อัปเดต 12:30', 400, 'end'));

write('4x3', 340, 220, 28,
  brand(16, 39, 19), refresh(302, 32, 19),
  text(16, 102, 41, amount, 700), pet(257, 54, 67),
  stat(16, 'ใช้วันนี้', '฿65.00'), stat(174, 'ล่าสุด', '-฿25.00 · 12:25'),
  text(16, 202, 13, 'นักเรียนตัวอย่าง'), text(324, 202, 12, 'อัปเดต 12:30', 400, 'end'));
