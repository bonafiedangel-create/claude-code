// Emblem drafts, round two: three directions drawn from Marilène Hodge's own story.
//   node scripts/make-emblems-2.mjs  ->  brand-kit/marilene-hodge/emblem-drafts/round-2/
import opentype from 'opentype.js';
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';

const F = 'node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-latin-';
const M5 = opentype.loadSync(F + '500-normal.woff'), R4 = opentype.loadSync(F + '400-normal.woff'), R5 = opentype.loadSync(F + '500-normal.woff');
const r2 = (n) => Math.round(n * 100) / 100;

function mhBox(size) {
  const m = M5.getPath('M', 0, 0, size).getBoundingBox(), h0 = R4.getPath('H', 0, 0, size).getBoundingBox();
  const hx = m.x2 - (h0.x2 - h0.x1) * 0.2 - h0.x1, h = R4.getPath('H', hx, 0, size).getBoundingBox();
  return { hx, x1: Math.min(m.x1, h.x1), x2: Math.max(m.x2, h.x2), y1: Math.min(m.y1, h.y1), y2: Math.max(m.y2, h.y2), stem: (m.x2 + h.x1) / 2 };
}
function mh(cx, cy, size) {
  const b = mhBox(size), tx = cx - (b.x1 + b.x2) / 2, ty = cy - (b.y1 + b.y2) / 2;
  return { svg: `<g transform="translate(${r2(tx)} ${r2(ty)})"><path d="${M5.getPath('M', 0, 0, size).toPathData(2)}"/><path d="${R4.getPath('H', b.hx, 0, size).toPathData(2)}"/></g>`, stemX: b.stem + tx, top: b.y1 + ty, bottom: b.y2 + ty };
}
function arc(text, cx, cy, radius, size, tracking, top = true, font = R5) {
  const g = [...text].map((ch) => ({ ch, adv: font.getAdvanceWidth(ch, size) }));
  const total = g.reduce((s, x) => s + x.adv, 0) + tracking * (g.length - 1);
  let s = -total / 2, out = '';
  for (const x of g) {
    const mid = s + x.adv / 2; s += x.adv + tracking;
    if (x.ch === ' ') continue;
    const a = top ? mid / radius - Math.PI / 2 : Math.PI / 2 - mid / radius;
    out += `<path transform="translate(${r2(cx + radius * Math.cos(a))} ${r2(cy + radius * Math.sin(a))}) rotate(${r2((a * 180) / Math.PI + (top ? 90 : -90))})" d="${font.getPath(x.ch, -x.adv / 2, top ? 0 : size * 0.66, size).toPathData(2)}"/>`;
  }
  return out;
}
function word(text, cx, y, size, tracking, font = R5) {
  let x = 0; const parts = [];
  for (const ch of text) { if (ch !== ' ') parts.push([ch, x]); x += font.getAdvanceWidth(ch, size) + tracking; }
  const w = x - tracking;
  return parts.map(([ch, px]) => `<path d="${font.getPath(ch, cx - w / 2 + px, y, size).toPathData(2)}"/>`).join('');
}
// the grave accent of "Marilène", drawn as a tapered stroke: thick at the top left, a point at the lower right
const accent = (x, y, len, rot = 0) => `<path transform="translate(${r2(x)} ${r2(y)}) rotate(${rot})" d="M${-len * 0.5} ${-len * 0.34}C${-len * 0.34} ${-len * 0.48} ${-len * 0.14} ${-len * 0.4} ${-len * 0.02} ${-len * 0.2}L${len * 0.5} ${len * 0.42}C${len * 0.2} ${len * 0.3} ${-len * 0.3} ${-len * 0.02} ${-len * 0.5} ${-len * 0.34}Z"/>`;
// engraved rosette: n interlaced sine waves around a ring (the guilloché of banknotes and notary seals)
function rosette(cx, cy, r0, amp, lobes, strands, sw) {
  let out = '';
  for (let j = 0; j < strands; j++) {
    const ph = (j / strands) * 2 * Math.PI; let d = '';
    for (let i = 0; i <= 720; i++) { const t = (i / 720) * 2 * Math.PI, r = r0 + amp * Math.sin(lobes * t + ph); d += `${i ? 'L' : 'M'}${r2(cx + r * Math.cos(t))} ${r2(cy + r * Math.sin(t))}`; }
    out += `<path d="${d}Z" stroke-width="${sw}"/>`;
  }
  return out;
}
const wave = (x1, x2, y, amp, n) => { let d = `M${x1} ${y}`; const w = (x2 - x1) / n; for (let i = 0; i < n; i++) d += `q${r2(w / 4)} ${-amp} ${r2(w / 2)} 0t${r2(w / 2)} 0`; return `<path d="${d}"/>`; };

export const EMBLEMS = {
  // 1. L'accent: the grave accent of her name becomes the mark, set like a flame over the shared stem
  accent: (c) => {
    const m = mh(200, 226, 150);
    return `<g fill="${c}">${m.svg}${accent(m.stemX + 4, m.top - 34, 50)}</g>`;
  },
  // 2. The engraved seal: guilloché line work, the monogram reversed out of a solid centre
  seal: (c, bg) => {
    const m = mh(200, 198, 66);
    let beads = ''; for (let i = 0; i < 72; i++) { const a = (i / 72) * 6.283; beads += `<circle cx="${r2(200 + 190 * Math.cos(a))}" cy="${r2(200 + 190 * Math.sin(a))}" r="1.7"/>`; }
    return `<g fill="none" stroke="${c}"><circle cx="200" cy="200" r="197" stroke-width="1.6"/>
      ${rosette(200, 200, 168, 13, 16, 10, 0.55)}
      <circle cx="200" cy="200" r="150" stroke-width="1.1"/><circle cx="200" cy="200" r="110" stroke-width="1.1"/>
      ${rosette(200, 200, 99, 6.5, 12, 6, 0.5)}</g>
    <g fill="${c}">${beads}${arc('MARILÈNE HODGE', 200, 200, 121, 23, 6.5, true)}${arc('RECOMMENCER', 200, 200, 121, 15, 9, false)}
      <circle cx="74" cy="200" r="2.6"/><circle cx="326" cy="200" r="2.6"/><circle cx="200" cy="200" r="86"/></g>
    <g fill="${bg}">${m.svg}${accent(m.stemX + 2, m.top - 15, 20)}</g>`;
  },
  // 3. The arms: a French shield reading sun, initials, mountains and sea, with a motto ribbon
  arms: (c, bg) => {
    const m = mh(200, 178, 54);
    const shield = 'M112 66H288V214Q288 276 200 304Q112 276 112 214Z';
    let rays = ''; for (let i = 0; i < 11; i++) { const a = Math.PI + (Math.PI * (i + 0.5)) / 11; rays += `<path d="M${r2(200 + 27 * Math.cos(a))} ${r2(116 + 27 * Math.sin(a))}L${r2(200 + (i % 2 ? 40 : 46) * Math.cos(a))} ${r2(116 + (i % 2 ? 40 : 46) * Math.sin(a))}"/>`; }
    let hatch = ''; for (let y = 70; y < 116; y += 4) hatch += `<path d="M112 ${y}H288"/>`;
    return `<defs><clipPath id="sh"><path d="${shield}"/></clipPath></defs>
    <g fill="none" stroke="${c}" stroke-linecap="round" stroke-linejoin="round">
      <g clip-path="url(#sh)"><g stroke-width=".5" opacity=".55">${hatch}</g>
        <path d="M112 116H288" stroke-width="1.4"/>
        <path d="M200 116m-20 0a20 20 0 0 1 40 0" fill="${bg}" stroke-width="1.6"/><g stroke-width="1.5">${rays}</g>
        <path d="M104 262L146 222L172 246L200 210L228 246L254 222L296 262" stroke-width="1.8"/>
        <g stroke-width="1.2">${wave(104, 296, 272, 5, 8)}${wave(104, 296, 284, 5, 8)}${wave(104, 296, 296, 5, 8)}</g></g>
      <path d="${shield}" stroke-width="2.6"/>
      <path d="M96 330Q200 352 304 330V356Q200 378 96 356Z" fill="${bg}" stroke-width="1.6"/>
      <path d="M96 330L76 322L84 340L76 352L96 356M304 330L324 322L316 340L324 352L304 356" stroke-width="1.6"/></g>
    <g fill="${c}">${m.svg}${accent(200, 44, 26)}${word('RECOMMENCER', 200, 354, 14, 6)}</g>`;
  },
};
const wrap = (body, bg) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">${bg ? `<rect width="400" height="400" fill="${bg}"/>` : ''}${body}</svg>`;
const OUT = 'brand-kit/marilene-hodge/emblem-drafts/round-2';
await mkdir(OUT, { recursive: true });
const names = Object.keys(EMBLEMS), tiles = [], W = 640;
const pair = [['#B89466', '#2A0D12', 'brass'], ['#5A1A24', '#EADBC8', 'bordeaux']];
for (const [i, n] of names.entries()) {
  for (const [r, [c, bg, cn]] of pair.entries()) {
    await writeFile(`${OUT}/emblem-${i + 1}-${n}-${cn}.svg`, wrap(EMBLEMS[n](c, bg), bg));
    tiles.push({ input: await sharp(Buffer.from(wrap(EMBLEMS[n](c, bg), bg)), { density: 220 }).resize(W).png().toBuffer(), left: i * W, top: r * W });
  }
  tiles.push({ input: await sharp(Buffer.from(wrap(EMBLEMS[n]('#B89466', '#2A0D12'), '#2A0D12')), { density: 220 }).resize(64).png().toBuffer(), left: i * W + W / 2 - 32, top: 2 * W + 24 });
  tiles.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="50"><text x="${W / 2}" y="34" text-anchor="middle" font-family="Georgia,serif" font-size="24" fill="#EADBC8">${i + 1}. ${n}</text></svg>`), left: i * W, top: 2 * W + 100 });
}
await sharp({ create: { width: W * 3, height: 2 * W + 160, channels: 3, background: '#1A080B' } }).composite(tiles).png().toFile(`${OUT}/emblem-drafts-round-2.png`);
console.log('wrote', OUT);
