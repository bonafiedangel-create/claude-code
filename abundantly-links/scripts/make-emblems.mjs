// Draft emblems for Marilène Hodge: four directions on one sheet, to choose from.
//   node scripts/make-emblems.mjs   ->  brand-kit/marilene-hodge/emblem-drafts/
import opentype from 'opentype.js';
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';

const F = 'node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-latin-';
const M5 = opentype.loadSync(F + '500-normal.woff'), R4 = opentype.loadSync(F + '400-normal.woff'), I4 = opentype.loadSync(F + '400-italic.woff');
const r2 = (n) => Math.round(n * 100) / 100;

// the approved MH monogram (H tucked 20% into the M), centred on cx, cy at a given cap size
function mh(cx, cy, size) {
  const m = M5.getPath('M', 0, 0, size).getBoundingBox(), h0 = R4.getPath('H', 0, 0, size).getBoundingBox();
  const hx = m.x2 - (h0.x2 - h0.x1) * 0.2 - h0.x1;
  const h = R4.getPath('H', hx, 0, size).getBoundingBox();
  const x1 = Math.min(m.x1, h.x1), x2 = Math.max(m.x2, h.x2), y1 = Math.min(m.y1, h.y1), y2 = Math.max(m.y2, h.y2);
  const tx = cx - (x1 + x2) / 2, ty = cy - (y1 + y2) / 2;
  return `<g transform="translate(${r2(tx)} ${r2(ty)})"><path d="${M5.getPath('M', 0, 0, size).toPathData(2)}"/><path d="${R4.getPath('H', hx, 0, size).toPathData(2)}"/></g>`;
}
// text set around a circle; top=true reads over the top, false reads along the bottom
function arc(text, cx, cy, radius, size, tracking, top = true, font = R4) {
  const g = [...text].map((ch) => ({ ch, adv: font.getAdvanceWidth(ch, size) }));
  const total = g.reduce((s, x) => s + x.adv, 0) + tracking * (g.length - 1);
  let s = -total / 2, out = '';
  for (const x of g) {
    const mid = s + x.adv / 2; s += x.adv + tracking;
    if (x.ch === ' ') continue;
    const a = top ? mid / radius - Math.PI / 2 : Math.PI / 2 - mid / radius;
    const px = cx + radius * Math.cos(a), py = cy + radius * Math.sin(a);
    const rot = top ? (a * 180) / Math.PI + 90 : (a * 180) / Math.PI - 90;
    out += `<path transform="translate(${r2(px)} ${r2(py)}) rotate(${r2(rot)})" d="${font.getPath(x.ch, -x.adv / 2, top ? 0 : size * 0.68, size).toPathData(2)}"/>`;
  }
  return out;
}
const word = (text, cx, y, size, tracking, font = R4) => {
  let x = 0; const parts = [];
  for (const ch of text) { if (ch !== ' ') parts.push([ch, x]); x += font.getAdvanceWidth(ch, size) + tracking; }
  const w = x - tracking;
  return parts.map(([ch, px]) => `<path d="${font.getPath(ch, cx - w / 2 + px, y, size).toPathData(2)}"/>`).join('');
};
// a half sun with rays, rising from a line at y
const sun = (cx, y, r, rays = 9, len = 16) => {
  let out = `<path d="M${cx - r} ${y}A${r} ${r} 0 0 1 ${cx + r} ${y}" />`;
  for (let i = 0; i < rays; i++) {
    const a = Math.PI + (Math.PI * (i + 0.5)) / rays;
    out += `<path d="M${r2(cx + (r + 7) * Math.cos(a))} ${r2(y + (r + 7) * Math.sin(a))}L${r2(cx + (r + 7 + len) * Math.cos(a))} ${r2(y + (r + 7 + len) * Math.sin(a))}"/>`;
  }
  return out;
};

export const EMBLEMS = {
  // A. a heraldic shield under a rising sun: the family-crest reading
  crest: (c) => `<g fill="none" stroke="${c}" stroke-linecap="round" stroke-width="2.4">
      <path d="M104 118H296V224C296 286 250 322 200 348C150 322 104 286 104 224Z"/>
      <path d="M116 130H284V224C284 277 244 309 200 333C156 309 116 277 116 224Z" stroke-width="1"/>
      <g stroke-width="2">${sun(200, 104, 20, 9, 14)}</g></g>
    <g fill="${c}">${mh(200, 214, 86)}<path d="M200 286l6 9-6 9-6-9z"/></g>`,
  // B. an oval signet with a beaded edge: the ring-and-wax reading
  signet: (c) => {
    let beads = '';
    for (let i = 0; i < 56; i++) { const a = (i / 56) * 6.283; beads += `<circle cx="${r2(200 + 118 * Math.cos(a))}" cy="${r2(200 + 150 * Math.sin(a))}" r="2.1"/>`; }
    return `<g fill="none" stroke="${c}"><ellipse cx="200" cy="200" rx="132" ry="164" stroke-width="2.6"/><ellipse cx="200" cy="200" rx="104" ry="136" stroke-width="1"/></g>
    <g fill="${c}">${beads}${mh(200, 196, 92)}${word('MARILÈNE HODGE', 200, 268, 15, 4.5)}<path d="M200 106l5 8-5 8-5-8z"/></g>`;
  },
  // C. a round stamp: the sun on the horizon above the initials, the name set around the rim
  stamp: (c) => `<g fill="none" stroke="${c}" stroke-linecap="round"><circle cx="200" cy="200" r="164" stroke-width="2.6"/><circle cx="200" cy="200" r="154" stroke-width="1"/><circle cx="200" cy="200" r="112" stroke-width="1"/>
      <g stroke-width="2">${sun(200, 168, 22, 9, 15)}<path d="M128 168H272"/></g></g>
    <g fill="${c}">${arc('MARILÈNE HODGE', 200, 200, 126, 26, 7, true)}${arc('MEDIA & PARTNERSHIPS', 200, 200, 126, 15, 5, false)}${mh(200, 222, 64)}
      <circle cx="68" cy="200" r="3"/><circle cx="332" cy="200" r="3"/></g>`,
  // D. a lozenge cartouche: the couture-label reading
  cartouche: (c) => `<g fill="none" stroke="${c}" stroke-linejoin="miter"><path d="M200 34L352 200L200 366L48 200Z" stroke-width="2.6"/><path d="M200 54L334 200L200 346L66 200Z" stroke-width="1"/></g>
    <g fill="${c}">${mh(200, 196, 78)}${word('Marilène Hodge', 200, 262, 21, 0.5, I4)}<path d="M200 96l5 8-5 8-5-8z"/><path d="M200 288l5 8-5 8-5-8z"/></g>`,
};
const wrap = (body, bg) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">${bg ? `<rect width="400" height="400" fill="${bg}"/>` : ''}${body}</svg>`;

const OUT = 'brand-kit/marilene-hodge/emblem-drafts';
await mkdir(OUT, { recursive: true });
const names = Object.keys(EMBLEMS), tiles = [];
for (const [i, n] of names.entries()) {
  await writeFile(`${OUT}/emblem-${String.fromCharCode(65 + i)}-${n}-brass.svg`, wrap(EMBLEMS[n]('#B89466')));
  await writeFile(`${OUT}/emblem-${String.fromCharCode(65 + i)}-${n}-bordeaux.svg`, wrap(EMBLEMS[n]('#5A1A24')));
  tiles.push({ input: await sharp(Buffer.from(wrap(EMBLEMS[n]('#B89466'), '#2A0D12')), { density: 144 }).resize(500).png().toBuffer(), left: i * 500, top: 0 });
  tiles.push({ input: await sharp(Buffer.from(wrap(EMBLEMS[n]('#5A1A24'), '#EADBC8')), { density: 144 }).resize(500).png().toBuffer(), left: i * 500, top: 500 });
  // how it holds up small (favicon size, shown 3x)
  tiles.push({ input: await sharp(Buffer.from(wrap(EMBLEMS[n]('#B89466'), '#2A0D12')), { density: 144 }).resize(48).resize(96, 96, { kernel: 'nearest' }).png().toBuffer(), left: i * 500 + 202, top: 1010 });
  const label = `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="60"><text x="250" y="40" text-anchor="middle" font-family="Georgia,serif" font-size="26" fill="#EADBC8">${String.fromCharCode(65 + i)} · ${n}</text></svg>`;
  tiles.push({ input: Buffer.from(label), left: i * 500, top: 1110 });
}
await sharp({ create: { width: 2000, height: 1180, channels: 3, background: '#1A080B' } }).composite(tiles).png().toFile(`${OUT}/emblem-drafts.png`);
console.log('wrote', OUT);
