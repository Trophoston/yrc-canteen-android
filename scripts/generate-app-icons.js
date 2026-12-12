/* global __dirname */
// Render the widget mascot at launcher, adaptive icon and splash-screen sizes.
const { Resvg } = require('@resvg/resvg-js');
const { writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { mascotSvg } = require('../assets/mascot');

const art = mascotSvg('฿295.00', true).replace(/<svg[^>]*>|<\/svg>/g, '');
function icon(file, scale, background = '', layers = art, width = 1024) {
  const pad = (100 - 100 * scale) / 2;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${width}" viewBox="0 0 100 100">
    ${background ? `<rect width="100" height="100" fill="${background}"/>` : ''}
    <g transform="translate(${pad} ${pad}) scale(${scale})">${layers}</g></svg>`;
  writeFileSync(join(__dirname, '..', 'assets', 'images', file), new Resvg(svg).render().asPng());
}
icon('bowl-icon.png', 0.82, '#FFD36A');
icon('bowl-adaptive.png', 0.63);
icon('bowl.png', 1, '', art, 384);
icon('bowl-mono.png', 0.63, '', `<path fill="#000" fill-rule="evenodd"
 d="M9 38Q10 27 23 23Q26 12 36 14Q49 3 64 14Q76 13 79 24Q89 24 91 38Q49 47 9 38
 M7 43Q50 52 93 43Q88 73 67 81V90Q50 95 33 90V81Q10 73 7 43
 M30 54a5 6 0 1 0 10 0a5 6 0 1 0 -10 0M60 54a5 6 0 1 0 10 0a5 6 0 1 0 -10 0
 M38 64Q49 69 62 64Q51 83 38 64M37 24C37 11 63 13 63 24C63 32 37 32 37 24"/>`);
