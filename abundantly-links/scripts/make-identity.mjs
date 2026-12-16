// The Marilène Hodge identity. One idea: the accent is the light.
// Nothing here is a typeface: the initials are written with a simulated broad-nib pen held at
// the angle of the grave accent in "Marilène", so every stroke is cut by her accent.
//   node scripts/make-identity.mjs  ->  brand-kit/marilene-hodge/identity/
import opentype from 'opentype.js';
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';

const dir = 'node_modules/@fontsource/';
const R4 = opentype.loadSync(dir + 'cormorant-garamond/files/cormorant-garamond-latin-400-normal.woff');
const I4 = opentype.loadSync(dir + 'cormorant-garamond/files/cormorant-garamond-latin-400-italic.woff');
const r2 = (n) => Math.round(n * 100) / 100;
export const C = { oxblood: '#2A0D12', bordeaux: '#5A1A24', parchment: '#EADBC8', brass: '#B89466', candle: '#F2C48D', ink: '#1A080B' };

/* ---------- the pen ---------- */
export const NIB_ANGLE = 42; // degrees: the slope of the grave accent
const NIB = 15.5; // nib width, in units where the capitals are 100 tall
const bez = (a, b, c, d) => (t) => { const u = 1 - t; return [u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0], u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1]]; };
/** One pen stroke: the nib (a slanted edge) dragged along a path. Thick across the nib, hairline along it. */
function stroke(path, pressure = () => 1, steps = 48) {
  const th = (NIB_ANGLE * Math.PI) / 180, quads = [], pts = [];
  for (let i = 0; i <= steps; i++) { const t = i / steps, [x, y] = path(t), h = (NIB * pressure(t)) / 2; pts.push([[x - Math.cos(th) * h, y + Math.sin(th) * h], [x + Math.cos(th) * h, y - Math.sin(th) * h]]); }
  for (let i = 0; i < steps; i++) {
    let q = [pts[i][0], pts[i][1], pts[i + 1][1], pts[i + 1][0]];
    const area = q.reduce((s, p, k) => { const n = q[(k + 1) % 4]; return s + p[0] * n[1] - n[0] * p[1]; }, 0);
    if (area < 0) q = q.reverse(); // one winding direction, so overlapping pieces add up and never cut holes
    quads.push('M' + q.map((p) => `${r2(p[0])} ${r2(p[1])}`).join('L') + 'Z');
  }
  return { d: quads.join(''), pts: pts.flat() };
}
const waist = (a = 0.1) => (t) => 1 - a * Math.sin(Math.PI * t); // a stem that narrows slightly at its middle, as a hand does
const STROKES = {
  m1: stroke(bez([8, -99], [6, -66], [4, -33], [2.5, 0]), () => 0.46),
  m2: stroke(bez([8, -99], [22, -68], [38, -34], [53, -3]), waist(0.08)),
  m3: stroke(bez([53, -3], [69, -36], [85, -70], [99, -99]), () => 0.5),
  m4: stroke(bez([99, -99], [99.6, -66], [99.6, -33], [99, 0]), waist()),
  h1: stroke(bez([113, -100], [112.4, -66], [112.4, -33], [113, 0]), waist()),
  bar: stroke(bez([113, -52], [134, -54], [158, -50], [179, -52]), () => 0.24),
  h2: stroke(bez([179, -100], [179.6, -66], [179.6, -33], [179, 0]), waist()),
  // the accent: the widest mark this pen can make, released to a point above the doubled stem
  // it swells like a flame catching, then is released to a point above the doubled stem
  accent: stroke(bez([79, -157], [90, -155], [103, -141], [108, -118]), (t) => (t < 0.3 ? 0.34 + 0.86 * Math.sin((t / 0.3) * Math.PI / 2) : 0.05 + 1.15 * Math.pow(1 - (t - 0.3) / 0.7, 0.85)), 72),
};
const LETTERS = ['m1', 'm2', 'm3', 'm4', 'h1', 'bar', 'h2'];
const dOf = (keys) => keys.map((k) => STROKES[k].d).join('');
const boxOf = (keys) => { const p = keys.flatMap((k) => STROKES[k].pts); const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); return { x1: Math.min(...xs), x2: Math.max(...xs), y1: Math.min(...ys), y2: Math.max(...ys) }; };

/** The written monogram, centred on (cx, cy). cap = height of the capitals in px. */
export function mark(cx, cy, cap, { accent = true, halo = null, haloW = 9, center = 'all' } = {}) {
  const keys = accent ? [...LETTERS, 'accent'] : LETTERS, k = cap / 100;
  const b = boxOf(center === 'letters' ? LETTERS : keys), tx = cx - ((b.x1 + b.x2) / 2) * k, ty = cy - ((b.y1 + b.y2) / 2) * k;
  const g = (extra) => `<path transform="translate(${r2(tx)} ${r2(ty)}) scale(${r2(k)})" d="${dOf(keys)}" stroke-linejoin="round" ${extra}/>`;
  const all = boxOf(keys);
  return {
    svg: halo ? g(`fill="currentColor" stroke="currentColor" stroke-width="${r2(haloW / k)}"`) : g('stroke="currentColor" fill="currentColor" stroke-width=".7"'),
    left: all.x1 * k + tx, right: all.x2 * k + tx, top: -100 * k + ty, base: ty, accentX: 97 * k + tx, accentY: -138 * k + ty, k,
  };
}
/** The accent on its own, its point at (px, py), L long. */
export function accent(px, py, L) {
  const k = L / 50;
  return `<path transform="translate(${r2(px - 108 * k)} ${r2(py + 118 * k)}) scale(${r2(k)})" d="${STROKES.accent.d}" stroke="currentColor" fill="currentColor" stroke-width=".7" stroke-linejoin="round"/>`;
}
/* ---------- the set name: typeset, with the È wearing the written accent ---------- */
export function wordmark(cx, y, size, tracking = 0.24) {
  const text = 'MARILENE HODGE', tr = tracking * size; let x = 0; const parts = [];
  for (const [i, ch] of [...text].entries()) { if (ch !== ' ') parts.push({ ch, x, i }); x += R4.getAdvanceWidth(ch, size) + tr; }
  const w = x - tr, x0 = cx - w / 2, cap = -R4.getPath('H', 0, 0, size).getBoundingBox().y1;
  const e = parts.find((p) => p.i === 5), eW = R4.getAdvanceWidth('E', size);
  return { svg: parts.map((p) => `<path d="${R4.getPath(p.ch, x0 + p.x, y, size).toPathData(2)}"/>`).join('') + accent(x0 + e.x + eW * 0.62, y - cap - size * 0.09, size * 0.3), w, cap };
}
const note = (text, x, y, size = 15, color = '#a58a6c', anchor = 'start') => {
  const w = I4.getAdvanceWidth(text, size), px = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
  return `<path fill="${color}" d="${I4.getPath(text, px, y, size).toPathData(2)}"/>`;
};

/* ---------- the emblem: her initials standing on a horizon, lit by their own accent ---------- */
export function emblem(c, bg) {
  const cx = 200, cy = 200, R = 181, horizon = 262;
  const m = mark(cx, 0, 90, { halo: bg, haloW: 9, center: 'letters' }), mk = mark(cx, 0, 90, { center: 'letters' });
  const lift = horizon - m.base; // stand the letters on the horizon
  const sx = m.accentX, sy = m.accentY + lift;
  let rays = '';
  const N = 72;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * 2 * Math.PI + 0.019, dx = Math.cos(a), dy = Math.sin(a);
    // where this ray meets the rim
    const ox = sx - cx, oy = sy - cy, bq = ox * dx + oy * dy, tEnd = -bq + Math.sqrt(bq * bq - (ox * ox + oy * oy - R * R));
    const kind = i % 4; // a rhythm of four: long, short, medium, short
    const t0 = kind === 0 ? 30 : kind === 2 ? 40 : 52, t1 = tEnd - (kind === 0 ? 4 : kind === 2 ? 14 : 30);
    if (t1 <= t0) continue;
    rays += `<path d="M${r2(sx + dx * t0)} ${r2(sy + dy * t0)}L${r2(sx + dx * t1)} ${r2(sy + dy * t1)}" stroke-width="${kind === 0 ? 1.1 : kind === 2 ? 0.7 : 0.45}"/>`;
  }
  // the ground: ruled lines that open with distance, parted by the light's reflection
  let ground = '';
  for (let k = 0, y = horizon + 7; y < cy + R; k++, y += 5.2 + k * 1.25) {
    const half = Math.sqrt(Math.max(0, R * R - (y - cy) ** 2)), gap = 5 + (y - horizon) * 0.34;
    ground += `<path d="M${r2(cx - half)} ${r2(y)}H${r2(sx - gap)}M${r2(sx + gap)} ${r2(y)}H${r2(cx + half)}" stroke-width="${r2(0.6 + k * 0.07)}"/>`;
    if (k % 2 === 0 && gap > 9) ground += `<path d="M${r2(sx - gap * 0.42)} ${r2(y)}h${r2(gap * 0.84)}" stroke-width="${r2(0.9 + k * 0.08)}"/>`;
  }
  const hh = Math.sqrt(R * R - (horizon - cy) ** 2);
  // the rim is one turn of the same pen: it thickens and thins exactly as the letters do
  const rim = stroke((t) => [cx + 191 * Math.cos(2 * Math.PI * t), cy + 191 * Math.sin(2 * Math.PI * t)], () => 0.42, 240).d;
  return `<defs><clipPath id="sky"><rect x="0" y="0" width="400" height="${horizon}"/></clipPath><clipPath id="disc"><circle cx="${cx}" cy="${cy}" r="${R}"/></clipPath></defs>
    <g fill="none" stroke="${c}" stroke-linecap="round"><g clip-path="url(#sky)"><g clip-path="url(#disc)">${rays}</g></g>
      <circle cx="${cx}" cy="${cy}" r="${R}" stroke-width=".9"/></g>
    <g color="${bg}" transform="translate(0 ${r2(lift)})">${m.svg}</g>
    <g fill="none" stroke="${c}" stroke-linecap="round"><g clip-path="url(#disc)">${ground}</g><path d="M${r2(cx - hh)} ${horizon}H${r2(cx + hh)}" stroke-width="1.4"/></g>
    <path d="${rim}" fill="${c}" stroke="${c}" stroke-width=".5" stroke-linejoin="round"/>
    <g color="${c}" transform="translate(0 ${r2(lift)})">${mk.svg}</g>`;
}
const frame = (x, y, w, h, vb, body, bg) => `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${vb}" preserveAspectRatio="xMidYMid meet">${bg ? `<rect x="-5000" y="-5000" width="10000" height="10000" fill="${bg}"/>` : ''}${body}</svg>`;
const markOnly = (c, cap = 120, w = 400, h = 320) => `<g color="${c}">${mark(w / 2, h / 2, cap).svg}</g>`;
function lockup(c, h = 220) {
  const m = mark(0, 0, 88), shift = 30 - m.left, m2 = mark(shift, h / 2 + 14, 88);
  const wm = wordmark(0, 0, 44), x0 = m2.right + 46, y = m2.base - (88 - wm.cap) / 2;
  return { svg: `<g color="${c}" fill="${c}">${m2.svg}<rect x="${r2(x0)}" y="${r2(m2.top)}" width="1.1" height="88"/>${wordmark(x0 + 40 + wm.w / 2, y, 44).svg}</g>`, w: x0 + 40 + wm.w + 30 };
}
function construction() {
  const m = mark(300, 232, 150), th = (NIB_ANGLE * Math.PI) / 180, k = m.k;
  const ax = m.accentX - 3 * k, ay = m.accentY, nx = Math.cos(th), ny = -Math.sin(th);
  const stemX = 106 * k + (m.left - boxOf([...LETTERS, 'accent']).x1 * k);
  return `<g color="${C.parchment}" opacity=".94">${m.svg}</g>
    <g fill="none" stroke="${C.brass}" stroke-width="1" stroke-dasharray="2 5"><path d="M60 ${r2(m.top)}H540M60 ${r2(m.base)}H540"/><path d="M${r2(stemX)} 30V${r2(m.base + 34)}"/></g>
    <g fill="none" stroke="${C.candle}" stroke-width="1.3"><path d="M${r2(ax - nx * 46)} ${r2(ay - ny * 46)}L${r2(ax + nx * 46)} ${r2(ay + ny * 46)}"/><path d="M${r2(ax + 34)} ${r2(ay)}A34 34 0 0 0 ${r2(ax + nx * 34)} ${r2(ay + ny * 34)}"/><path d="M${r2(ax)} ${r2(ay)}h52" stroke-dasharray="2 4"/></g>
    ${note('The pen is held at ' + NIB_ANGLE + '°, the slope of her accent.', 60, 46, 18, C.candle)}${note('one stem, written twice', stemX + 12, m.base + 34, 17)}`;
}
function wax() {
  const m = mark(200, 198, 78);
  return `<defs><radialGradient id="wx" cx="36%" cy="30%" r="80%"><stop offset="0" stop-color="#b23a47"/><stop offset=".55" stop-color="#7a1826"/><stop offset="1" stop-color="#3e0a12"/></radialGradient>
      <filter id="sh" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter></defs>
    <ellipse cx="206" cy="218" rx="150" ry="146" fill="#000" opacity=".55" filter="url(#sh)"/>
    <path d="M200 52C262 46 334 92 346 166C360 238 318 322 236 346C160 366 76 330 56 250C36 170 96 62 200 52Z" fill="url(#wx)"/>
    <circle cx="200" cy="200" r="116" fill="none" stroke="#2c060c" stroke-width="2.5" opacity=".5"/><circle cx="200" cy="200" r="113" fill="none" stroke="#e8a9a0" stroke-width=".8" opacity=".3"/>
    <g color="#2c060c" opacity=".7" transform="translate(1.8 2.2)">${m.svg}</g><g color="#f0c3b6">${m.svg}</g>`;
}
function card() {
  const wm = wordmark(260, 262, 15, 0.34);
  return `<defs><filter id="cs" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="10"/></filter></defs>
    <rect x="18" y="26" width="500" height="300" fill="#000" opacity=".5" filter="url(#cs)"/><rect x="10" y="10" width="500" height="300" fill="${C.parchment}"/>
    ${frame(170, 36, 180, 180, '0 0 400 400', emblem(C.bordeaux, C.parchment))}<g color="${C.bordeaux}" fill="${C.bordeaux}">${wm.svg}</g>`;
}
function sizes() {
  let out = '', x = 20;
  for (const px of [120, 64, 32]) { out += frame(x, 150 - px / 2, px, px, '0 0 400 400', emblem(C.brass, C.oxblood), C.oxblood); x += px + 26; }
  x += 34;
  for (const px of [96, 48, 24]) { out += frame(x, 150 - px / 2, px, px, '0 0 400 400', `<rect width="400" height="400" rx="72" fill="${C.oxblood}"/><g color="${C.brass}">${mark(200, 200, 150).svg}</g>`); x += px + 26; }
  x += 34;
  for (const px of [64, 32, 16]) { out += frame(x, 150 - px / 2, px, px, '0 0 100 100', `<rect width="100" height="100" rx="18" fill="${C.oxblood}"/><g color="${C.candle}">${accent(82, 82, 86)}</g>`); x += px + 22; }
  return out + note('the emblem, 64 px and up', 20, 256, 17) + note('the initials, down to 24 px', 322, 256, 17) + note('the accent, below that', 584, 256, 17);
}

const OUT = 'brand-kit/marilene-hodge/identity';
await mkdir(OUT, { recursive: true });
const std = (body, vb, bg) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}">${bg ? `<rect width="100%" height="100%" fill="${bg}"/>` : ''}${body}</svg>`;
for (const [n, c] of Object.entries({ brass: C.brass, bordeaux: C.bordeaux, parchment: C.parchment, oxblood: C.oxblood })) {
  await writeFile(`${OUT}/mh-initials-${n}.svg`, std(markOnly(c), '0 0 400 320'));
  const l = lockup(c); await writeFile(`${OUT}/mh-signature-${n}.svg`, std(l.svg, `0 0 ${r2(l.w)} 220`));
  await writeFile(`${OUT}/mh-accent-${n}.svg`, std(`<g color="${c}">${accent(82, 82, 86)}</g>`, '0 0 100 100'));
}
await writeFile(`${OUT}/mh-emblem-brass-on-oxblood.svg`, std(emblem(C.brass, C.oxblood), '0 0 400 400', C.oxblood));
await writeFile(`${OUT}/mh-emblem-bordeaux-on-parchment.svg`, std(emblem(C.bordeaux, C.parchment), '0 0 400 400', C.parchment));

const L = lockup(C.bordeaux);
const board = `<svg xmlns="http://www.w3.org/2000/svg" width="2400" height="1600" viewBox="0 0 2400 1600"><rect width="2400" height="1600" fill="${C.ink}"/>
  ${frame(0, 0, 1000, 1000, '-20 -20 440 440', emblem(C.brass, C.oxblood), C.oxblood)}
  ${frame(1000, 0, 700, 560, '0 0 400 320', markOnly(C.bordeaux, 124), C.parchment)}
  ${frame(1700, 0, 700, 560, '-20 -20 440 440', emblem(C.bordeaux, '#f3e8d9'), '#f3e8d9')}
  ${frame(1000, 560, 1400, 440, `-40 -10 ${r2(L.w + 80)} 240`, L.svg, '#f3e8d9')}
  ${frame(0, 1000, 780, 520, '0 0 600 400', construction(), '#220a0f')}
  ${frame(780, 1000, 860, 520, '0 0 800 300', sizes(), C.ink)}
  ${frame(1640, 1000, 360, 520, '0 -60 400 520', wax(), '#160609')}
  ${frame(2000, 1000, 400, 520, '-10 -110 540 560', card(), '#160609')}
  ${note('Marilène Hodge. The accent is the light.'.replace('è', 'e'), 60, 1568, 22, C.brass)}
</svg>`;
await sharp(Buffer.from(board), { density: 96 }).png().toFile(`${OUT}/identity-board.png`);
console.log('wrote', OUT);
