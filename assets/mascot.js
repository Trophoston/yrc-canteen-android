// Shared by Android, the launcher preview generator and the static website.
// Keep paths self-contained for AndroidSVG. No user text is interpolated.
function mascotSvg(balance, spentToday) {
  const amount = Number((balance || '').replace(/,/g, '').match(/-?\d+(?:\.\d+)?/)?.[0]) || 0;
  const tier = amount >= 500 ? 4 : amount >= 200 ? 3 : amount >= 50 ? 2 : amount >= 1 ? 1 : 0;
  const bowl = ['#f89875', '#ffad53', '#ffcb55', '#ff644c', '#82d5ac'][tier];
  const ink = '#211e1a';
  const white = '#fff2d4';
  const happy = spentToday || tier > 2;
  const eyes = happy ? `
    <g fill="${white}" stroke-width="2.4">
      <ellipse cx="40" cy="52" rx="7.2" ry="10.8" transform="rotate(14 40 52)"/>
      <ellipse cx="62" cy="51" rx="6.8" ry="10.2" transform="rotate(14 62 51)"/>
    </g>
    <path fill="${ink}" stroke="none" d="M47 46Q44 39 40 51L44 53 39 54Q38 66 45 58Q49 52 47 46M69 45Q65 39 61 50L65 52 60 53Q59 65 66 57Q70 51 69 45"/>`
    : `<g fill="${ink}"><ellipse cx="39" cy="55" rx="2.5" ry="5"/><ellipse cx="62" cy="54" rx="2.5" ry="5"/></g>`;
  const mouth = spentToday ? `
    <path d="M38 64Q51 70 63 62Q61 79 51 79Q42 79 38 64Z" fill="${ink}"/>
    <path d="M44 73Q51 68 58 74Q51 82 44 73" stroke="none" fill="#ff896e"/>`
    : `<path d="${['M42 72Q51 62 60 72','M44 69L58 68','M42 66Q51 75 61 65','M39 64Q50 78 63 63','M37 63Q51 83 65 62'][tier]}" fill="none"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
    <g stroke="${ink}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
      <path d="M35 79L33 89Q49 95 67 89L65 79Z" fill="${white}"/>
      <path d="M7 40C13 19 83 17 93 39Q86 85 50 85Q14 86 7 40Z" fill="${bowl}"/>
      <path d="M10 40Q7 32 16 30Q16 21 26 22Q30 11 39 18Q49 8 58 16Q71 9 75 23Q84 20 84 30Q93 31 90 39Q63 52 10 40Z" fill="${white}"/>
      <path d="M22 27C21 19 29 22 32 16C38 4 55 11 62 14Q79 14 78 26C80 33 65 39 56 35C45 30 39 40 29 35Q20 34 22 27Z" fill="#fff9e7" stroke-width="2"/>
      <path d="M36 23C34 14 46 10 53 13Q66 16 64 25C61 33 52 27 44 28Q37 28 36 23Z" fill="#ffc929" stroke-width="2"/>
      <path d="M43 19L48 17" stroke="#fff9e7"/>
      <path d="M7 39Q47 51 93 39M17 50L22 52M19 56L23 57M81 51L84 49M79 57L82 55" stroke-width="1.8" fill="none"/>
      ${eyes}${mouth}
      <path d="M27 59L24 64M32 60L29 65M72 59L69 64M77 58L74 63" stroke-width="2"/>
      ${spentToday || tier === 4 ? '<path d="M12 7L15 14 21 16 14 19 12 25 9 19 3 17 9 14ZM88 5L90 10 96 12 91 15 89 20 86 15 81 13 86 10Z" fill="#ffcf49" stroke-width="2"/>' : ''}
    </g>
  </svg>`;
}

if (typeof module !== 'undefined') module.exports = { mascotSvg };
