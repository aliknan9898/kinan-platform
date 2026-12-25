'use strict';
/**
 * Draws the logo (512×512) and the cover (1600×400) of the company shops that have none, in the shops' flat one-colour
 * style: node scripts/make-shop-art.js [slug …]   (a slug given by name is drawn again)
 * The drawings are original vector shapes; no photo, brand or third-party artwork is used.
 */
const fs = require('fs'); const path = require('path'); const sharp = require('sharp');
const { SHOPS } = require('../src/services/catalog/brandShops');

// Each mark is drawn on a 100×100 grid. F = filled with the shop's colour, B = cut out in the background colour.
const F = 'fill="var(--c)"'; const B = 'fill="var(--b)"';
const L = (w) => `fill="none" stroke="var(--c)" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
const LB = (w) => `fill="none" stroke="var(--b)" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
const spokes = (cx, cy, r, n, w) => Array.from({ length: n }, (_, i) => { const a = i * Math.PI * 2 / n; return `<path d="M${cx} ${cy}L${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}" ${L(w)}/>`; }).join('');
const teeth = (cx, cy, r, n, w, h) => Array.from({ length: n }, (_, i) => `<rect x="${cx - w / 2}" y="${cy - r - h}" width="${w}" height="${h + 4}" rx="2" transform="rotate(${i * 360 / n} ${cx} ${cy})" ${F}/>`).join('');
const MARKS = {
  motoforge: `<circle cx="22" cy="66" r="15" ${L(6)}/><circle cx="78" cy="66" r="15" ${L(6)}/><circle cx="22" cy="66" r="4" ${F}/><circle cx="78" cy="66" r="4" ${F}/><path d="M22 66L38 46H60L78 66M60 46L53 28H64" ${L(6)}/><path d="M12 40H40L46 46H64L58 62H40Z" ${F}/>`,
  partsdepot: `${teeth(50, 50, 32, 8, 13, 10)}<circle cx="50" cy="50" r="33" ${F}/><circle cx="50" cy="50" r="20" ${B}/><path d="M50 34A16 16 0 0 1 66 50H58A8 8 0 0 0 50 42ZM50 66A16 16 0 0 1 34 50H42A8 8 0 0 0 50 58Z" ${F}/>`,
  spokeworks: `<circle cx="50" cy="50" r="38" ${L(8)}/>${spokes(50, 50, 34, 12, 2.6)}<circle cx="50" cy="50" r="9" ${F}/><circle cx="50" cy="50" r="3.5" ${B}/>`,
  reelharbor: `<path d="M8 50C22 26 50 22 68 44L90 28V72L68 56C50 78 22 74 8 50Z" ${F}/><circle cx="26" cy="46" r="4" ${B}/><path d="M42 36C48 44 48 56 42 64" ${LB(4)}/>`,
  chordhouse: `<g transform="rotate(40 50 50)"><rect x="46" y="4" width="8" height="46" rx="2" ${F}/><rect x="42" y="0" width="16" height="13" rx="3" ${F}/><path d="M50 40C62 40 64 48 61 54C59 59 70 62 70 76C70 90 60 98 50 98S30 90 30 76C30 62 41 59 39 54C36 48 38 40 50 40Z" ${F}/><circle cx="50" cy="69" r="8" ${B}/><rect x="41" y="84" width="18" height="4" rx="2" ${B}/></g>`,
  safenest: `<path d="M50 6L86 18V46C86 70 70 86 50 95C30 86 14 70 14 46V18Z" ${F}/><path d="M50 30L72 49H66V68H34V49H28Z" ${B}/><rect x="45" y="54" width="10" height="14" ${F}/>`,
  brightbrew: `<path d="M26 34H68L74 88H20Z" ${F}/><path d="M30 34C30 16 64 16 64 34" ${L(6)}/><circle cx="47" cy="15" r="5" ${F}/><path d="M71 44C92 42 92 74 74 76" ${L(6)}/><path d="M26 44L10 34L14 30L28 34Z" ${F}/><path d="M32 72H62" ${LB(4)}/><path d="M50 46L42 58H52L46 68" ${LB(3.6)}/>`,
  fixtureworks: `<rect x="28" y="12" width="28" height="8" rx="4" ${F}/><rect x="38" y="16" width="8" height="16" ${F}/><path d="M10 34H60C78 34 86 44 86 62H66C66 56 63 54 58 54H10Z" ${F}/><rect x="6" y="28" width="9" height="32" rx="3" ${F}/><path d="M76 72C82 80 84 84 84 87A8 8 0 0 1 68 87C68 84 70 80 76 72Z" ${F}/>`,
  handybench: `<g transform="rotate(45 50 50)"><rect x="44" y="30" width="12" height="66" rx="5" ${F}/><path d="M26 10H66C74 10 78 16 78 24V30H26Z" ${F}/></g><g transform="rotate(-45 50 50)"><rect x="45" y="34" width="10" height="62" rx="5" ${F} stroke="var(--b)" stroke-width="3"/><path d="M50 4A17 17 0 0 0 40 35H60A17 17 0 0 0 50 4Z" ${F}/><rect x="45" y="0" width="10" height="20" ${B}/></g>`,
  deskory: `<rect x="18" y="46" width="44" height="46" rx="6" ${F}/><path d="M28 46V16L34 6L40 16V46Z" ${F}/><rect x="46" y="14" width="10" height="34" rx="3" ${F}/><path d="M28 18H40M46 24H56" ${LB(3)}/><rect x="68" y="58" width="16" height="34" rx="4" ${F}/><path d="M26 62H54" ${LB(4)}/>`,
  calmroot: `<path d="M50 12C64 28 64 48 50 62C36 48 36 28 50 12Z" ${F}/><path d="M14 34C34 34 46 46 48 66C28 66 16 54 14 34ZM86 34C66 34 54 46 52 66C72 66 84 54 86 34Z" ${F}/><path d="M20 78H80M32 90H68" ${L(6)}/>`,
  roamkit: `<path d="M38 24V12H62V24" ${L(6)}/><rect x="20" y="24" width="60" height="60" rx="9" ${F}/><path d="M36 34V74M64 34V74" ${LB(4)}/><circle cx="34" cy="90" r="5" ${F}/><circle cx="66" cy="90" r="5" ${F}/>`,
  confettilane: `<path d="M10 92L32 32L70 68Z" ${F}/><path d="M25 52L52 78M18 72L32 84" ${LB(4)}/><path d="M48 30C44 18 56 16 52 6M70 52C82 56 84 44 94 48M58 42L78 20" ${L(5)}/><circle cx="86" cy="12" r="5" ${F}/><circle cx="68" cy="8" r="3.6" ${F}/><circle cx="92" cy="30" r="3.6" ${F}/>`,
  pixelden: `<path d="M28 28H72C88 28 94 48 95 64C96 80 82 82 74 70L68 62H32L26 70C18 82 4 80 5 64C6 48 12 28 28 28Z" ${F}/><path d="M22 46H38M30 38V54" ${LB(5)}/><circle cx="66" cy="50" r="4.4" ${B}/><circle cx="77" cy="42" r="4.4" ${B}/>`
};
const paint = (svg, c, b) => svg.replaceAll('var(--c)', c).replaceAll('var(--b)', b);

async function draw(shop) {
  const [color, light] = shop.colors; const mark = MARKS[shop.slug];
  const out = (kind) => path.join(__dirname, '..', 'public', 'assets', `shop-${shop.slug}-${kind}`);
  const logo = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" fill="${light}"/><g transform="translate(96 96) scale(3.2)">${paint(mark, color, light)}</g></svg>`;
  await sharp(Buffer.from(logo)).png({ palette: true, colours: 32 }).toFile(out('logo.png'));
  // cover: the mark large at the right, repeated softly behind; the shop's name is written by the page itself
  const soft = Array.from({ length: 24 }, (_, i) => `<g opacity="0.07" transform="translate(${(i % 12) * 145 - 20 + (i > 11 ? 72 : 0)} ${i > 11 ? 230 : 40}) scale(1.05)">${paint(mark, '#FFFFFF', color)}</g>`).join('');
  const cover = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="400"><defs><linearGradient id="g" x1="0" x2="1" y2="0.4"><stop offset="0" stop-color="#101828"/><stop offset="1" stop-color="${color}"/></linearGradient></defs><rect width="1600" height="400" fill="${color}"/>${soft}<rect width="1600" height="400" fill="url(#g)" opacity="0.72"/><circle cx="1250" cy="200" r="158" fill="${light}"/><g transform="translate(1150 100) scale(2)">${paint(mark, color, light)}</g></svg>`;
  await sharp(Buffer.from(cover)).jpeg({ quality: 84 }).toFile(out('cover.jpg'));
}

(async () => {
  const asked = process.argv.slice(2);
  for (const shop of SHOPS) {
    if (!MARKS[shop.slug]) continue;
    const missing = !fs.existsSync(path.join(__dirname, '..', 'public', 'assets', `shop-${shop.slug}-logo.png`));
    if (asked.length ? asked.includes(shop.slug) : missing) { await draw(shop); console.log(shop.slug); }
  }
})();
