// Builds the Marilène Hodge "MH" identity from Cormorant Garamond, converted to outlines
// (so it looks the same everywhere, no font needed): monogram, seal and horizontal lockup,
// in four colours, as SVG for the web and PNG for Shopify and social profiles.
//   node scripts/make-monogram.mjs
import opentype from 'opentype.js';
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';

const FONTS = 'node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-latin-';
const upright = opentype.loadSync(FONTS + '500-normal.woff');
const light = opentype.loadSync(FONTS + '400-normal.woff');

export const COLORS = {
  brass: '#B89466', // on oxblood and Bordeaux
  bordeaux: '#5A1A24', // on parchment and ivory
  parchment: '#EADBC8', // reversed, on photos and dark grounds
  oxblood: '#2A0D12', // one-colour dark
};
const OXBLOOD = '#2A0D12', PARCHMENT = '#EADBC8';

const r2 = (n) => Math.round(n * 100) / 100;
const pathD = (font, text, x, y, size, opts) => font.getPath(text, x, y, size, opts).toPathData(2);
const bbox = (font, text, x, y, size, opts) => font.getPath(text, x, y, size, opts).getBoundingBox();

/* ---------- the monogram: the H tucked into the M's right leg (approved option "0.2") ---------- */
// The H overlaps the M by 20% of the H's width, so its left stem sits just inside the M's
// right leg and the two stems read as a doubled line.
const OVERLAP = 0.2;
function monogram(size = 300) {
  const m = bbox(upright, 'M', 0, 0, size);
  const h0 = bbox(light, 'H', 0, 0, size);
  const hx = m.x2 - (h0.x2 - h0.x1) * OVERLAP - h0.x1;
  const h = bbox(light, 'H', hx, 0, size);
  const x1 = Math.min(m.x1, h.x1), x2 = Math.max(m.x2, h.x2), y1 = Math.min(m.y1, h.y1), y2 = Math.max(m.y2, h.y2);
  return {
    d: [pathD(upright, 'M', 0, 0, size), pathD(light, 'H', hx, 0, size)],
    box: { x: x1, y: y1, w: x2 - x1, h: y2 - y1 },
  };
}

/* ---------- letters set around a circle ---------- */
function arcText(text, cx, cy, radius, size, tracking, font = light) {
  const glyphs = [...text].map((ch) => ({ ch, adv: font.getAdvanceWidth(ch, size) }));
  const total = glyphs.reduce((s, g) => s + g.adv, 0) + tracking * (glyphs.length - 1);
  let s = -total / 2;
  return glyphs
    .map((g) => {
      const mid = s + g.adv / 2;
      s += g.adv + tracking;
      if (g.ch === ' ') return '';
      const a = mid / radius - Math.PI / 2; // centred on 12 o'clock
      const x = cx + radius * Math.cos(a), y = cy + radius * Math.sin(a);
      return `<path transform="translate(${r2(x)} ${r2(y)}) rotate(${r2((a * 180) / Math.PI + 90)})" d="${pathD(font, g.ch, -g.adv / 2, 0, size)}"/>`;
    })
    .join('');
}

function svg(w, h, body, bg) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${r2(w)} ${r2(h)}" width="${r2(w)}" height="${r2(h)}" role="img" aria-label="Marilène Hodge">${
    bg ? `<rect width="100%" height="100%" fill="${bg}"/>` : ''
  }${body}</svg>`;
}

/* 1. Monogram alone */
function markSvg(color, pad = 24) {
  const m = monogram();
  const W = m.box.w + pad * 2, H = m.box.h + pad * 2;
  const g = `<g fill="${color}" transform="translate(${r2(pad - m.box.x)} ${r2(pad - m.box.y)})">${m.d.map((d) => `<path d="${d}"/>`).join('')}</g>`;
  return { svg: svg(W, H, g), w: W, h: H };
}

/* 2. Seal: two rules, the name around the top, a small lozenge at the foot, MH at the centre */
function sealSvg(color, bg) {
  const S = 512, c = S / 2;
  const m = monogram(190);
  const tx = c - (m.box.x + m.box.w / 2), ty = c - (m.box.y + m.box.h / 2) + 6;
  const body = `<g fill="none" stroke="${color}">
      <circle cx="${c}" cy="${c}" r="238" stroke-width="3"/>
      <circle cx="${c}" cy="${c}" r="226" stroke-width="1"/>
      <circle cx="${c}" cy="${c}" r="150" stroke-width="1"/>
    </g>
    <g fill="${color}">
      ${arcText('MARILÈNE HODGE', c, c, 180, 40, 9)}
      <path d="M${c} ${c + 172} l9 13 -9 13 -9 -13z"/>
      <circle cx="${c - 150 * Math.cos(Math.PI / 4) - 32}" cy="${c + 150 * Math.sin(Math.PI / 4) + 32}" r="3.2"/>
      <circle cx="${c + 150 * Math.cos(Math.PI / 4) + 32}" cy="${c + 150 * Math.sin(Math.PI / 4) + 32}" r="3.2"/>
      <g transform="translate(${r2(tx)} ${r2(ty)})">${m.d.map((d) => `<path d="${d}"/>`).join('')}</g>
    </g>`;
  return { svg: svg(S, S, body, bg), w: S, h: S };
}

/* 3. Horizontal lockup: monogram | MARILÈNE HODGE (for a Shopify header) */
function lockupSvg(color) {
  const m = monogram(200);
  const pad = 20, gap = 34;
  const nameSize = 64, tracking = 0.2 * nameSize;
  const name = 'MARILÈNE HODGE';
  // set the name with letter spacing, glyph by glyph
  let x = 0;
  const parts = [];
  for (const ch of name) {
    if (ch !== ' ') parts.push({ ch, x });
    x += light.getAdvanceWidth(ch, nameSize) + tracking;
  }
  const nameW = x - tracking;
  const nb = bbox(light, 'MH', 0, 0, nameSize);
  const capH = -nb.y1;
  const H = m.box.h + pad * 2;
  const markX = pad - m.box.x, markY = pad - m.box.y;
  const ruleX = pad + m.box.w + gap;
  const nameX = ruleX + 1 + gap;
  const baseline = H / 2 + capH / 2;
  const W = nameX + nameW + pad;
  const body = `<g fill="${color}">
      <g transform="translate(${r2(markX)} ${r2(markY)})">${m.d.map((d) => `<path d="${d}"/>`).join('')}</g>
      <rect x="${r2(ruleX)}" y="${r2(pad + m.box.h * 0.12)}" width="1.5" height="${r2(m.box.h * 0.76)}"/>
      ${parts.map((p) => `<path d="${pathD(light, p.ch, nameX + p.x, baseline, nameSize)}"/>`).join('')}
    </g>`;
  return { svg: svg(W, H, body), w: W, h: H };
}

/* ---------- write everything ---------- */
const WEB = 'public/brand/mh';
const KIT = 'brand-kit/marilene-hodge';
await mkdir(WEB, { recursive: true });
for (const d of ['svg', 'png', 'shopify']) await mkdir(`${KIT}/${d}`, { recursive: true });

const png = (svgText, file, width) => sharp(Buffer.from(svgText), { density: 300 }).resize({ width }).png().toFile(file);

for (const [name, color] of Object.entries(COLORS)) {
  const mark = markSvg(color), seal = sealSvg(color), lock = lockupSvg(color);
  await writeFile(`${KIT}/svg/mh-monogram-${name}.svg`, mark.svg);
  await writeFile(`${KIT}/svg/mh-seal-${name}.svg`, seal.svg);
  await writeFile(`${KIT}/svg/mh-lockup-horizontal-${name}.svg`, lock.svg);
  await png(mark.svg, `${KIT}/png/mh-monogram-${name}-1000.png`, 1000);
  await png(seal.svg, `${KIT}/png/mh-seal-${name}-1080.png`, 1080);
  await png(lock.svg, `${KIT}/png/mh-lockup-horizontal-${name}-2400.png`, 2400);
}

// Website copies (the wax seal and footer use these)
await writeFile(`${WEB}/mh-monogram-parchment.svg`, markSvg(COLORS.parchment).svg);
await writeFile(`${WEB}/mh-monogram-brass.svg`, markSvg(COLORS.brass).svg);

// Shopify-ready files
const lockBordeaux = lockupSvg(COLORS.bordeaux).svg, lockParch = lockupSvg(COLORS.parchment).svg;
await png(lockBordeaux, `${KIT}/shopify/shopify-header-logo-bordeaux-1200.png`, 1200);
await png(lockParch, `${KIT}/shopify/shopify-header-logo-parchment-1200.png`, 1200);
await png(sealSvg(COLORS.brass, OXBLOOD).svg, `${KIT}/shopify/shopify-social-sharing-seal-oxblood-1080.png`, 1080);
await png(sealSvg(COLORS.bordeaux, PARCHMENT).svg, `${KIT}/shopify/shopify-social-sharing-seal-parchment-1080.png`, 1080);
const fav = (w) => {
  const m = markSvg(COLORS.brass, 70);
  const side = Math.max(m.w, m.h);
  const body = `<rect width="${side}" height="${side}" rx="${side * 0.18}" fill="${OXBLOOD}"/><g transform="translate(${(side - m.w) / 2} ${(side - m.h) / 2})">${m.svg.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>`;
  return png(svg(side, side, body), `${KIT}/shopify/shopify-favicon-${w}.png`, w);
};
await fav(512);
await fav(180);
await fav(32);
console.log('MH identity written to', KIT, 'and', WEB);
