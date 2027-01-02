/* Logo maker: for a buyer who has no logo yet. Sets their own name in the
   typefaces Folio ships, entirely on this device. Each result is stored as an
   ordinary transparent PNG, so backup, export and every logo control treat it
   like an uploaded file. */
(function () {
  const F = window.Folio, R = window.FolioRender, { h, icon, toast, dialog } = F;
  const SERIF = '"Instrument Serif", Georgia, serif', GROT = '"Bricolage Grotesque", "Arial Narrow", Arial, sans-serif', SANS = '"Instrument Sans", "Helvetica Neue", Arial, sans-serif';
  const INK = '#191816', LIGHT = '#FFFDF9', MADE = 'folio-made-logo';
  const LINK = /^(&|\+|and|the|of|for|by|a|an|et|de|la|le|y)$/i;

  const STYLES = {
    serif: { name: 'Serif wordmark', font: () => `400 100px ${SERIF}`, track: -2, lh: 0.94 },
    italic: { name: 'Roman and italic', font: (i, n) => `${i === n - 1 ? 'italic ' : ''}400 100px ${SERIF}`, track: -2, lh: 0.94 },
    lower: { name: 'Bold lowercase', font: () => `760 100px ${GROT}`, track: -5, lh: 0.95, lower: true },
    stacked: { name: 'Stacked sans', font: () => `650 100px ${SANS}`, track: -4.5, lh: 1, stack: true },
    initials: { name: 'Initials', initials: true, font: (i, n) => `${i === n - 1 && n > 1 ? 'italic ' : ''}400 100px ${SERIF}`, track: -4, lh: 1 },
    block: { name: 'Initials in a block', initials: true, block: true, font: () => `760 100px ${GROT}`, track: -5, lh: 1 }
  };

  const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  function initialsOf(name) {
    const all = name.split(' '), key = all.filter((w) => !LINK.test(w) && /[\p{L}\p{N}]/u.test(w));
    const first = (w) => { const m = w.match(/[\p{L}\p{N}]/u); return m ? m[0].toUpperCase() : ''; };
    const use = (key.length ? key : all).slice(0, 2).map(first).filter(Boolean);
    if (!use.length) return [[...name][0] || ''];
    const joined = key.length === 2 && all.some((w) => /^(&|\+|and|et|y)$/i.test(w));
    return joined ? [use[0], '&', use[1]] : use;
  }
  /* Every way to break the words over n lines, keeping the one whose longest line is shortest. */
  function breakInto(widths, gap, n) {
    let best = null;
    const walk = (from, left, acc, max) => {
      if (best && max >= best.max) return;
      if (left === 1) { const w = widths.slice(from).reduce((a, b) => a + b + gap, -gap); const m = Math.max(max, w); if (!best || m < best.max) best = { max: m, cuts: acc.concat(widths.length) }; return; }
      let w = -gap;
      for (let i = from; i < widths.length - left + 1; i++) { w += widths[i] + gap; walk(i + 1, left - 1, acc.concat(i + 1), Math.max(max, w)); }
    };
    walk(0, n, [], 0);
    return best;
  }

  /** Draws one option onto a transparent canvas, trimmed to its ink. */
  function draw(style, name, color, maxW) {
    const S = STYLES[style], probe = document.createElement('canvas').getContext('2d');
    const words = (S.initials ? initialsOf(name) : (S.lower ? name.toLowerCase() : name).split(' ')).slice(0, 24);
    const gap = S.initials ? 0 : 24, setFont = (c, i) => { c.font = S.font(i, words.length); if ('letterSpacing' in c) c.letterSpacing = S.track + 'px'; };
    const widths = words.map((w, i) => { setFont(probe, i); return probe.measureText(w).width; });
    let pick = null;
    const most = S.initials ? 1 : Math.min(words.length, 4);
    for (let n = 1; n <= most; n++) {
      const b = breakInto(widths, gap, n), fit = Math.min(324 / b.max, 113 / (n * 100 * S.lh));
      // A short name stays on one line unless the style is a stacked one.
      const score = fit * (n === 1 && !S.stack && name.length <= 16 ? 3 : 1) * (S.stack && n === 1 && words.length > 1 ? 0.2 : 1);
      if (!pick || score > pick.score) pick = { score, n, max: b.max, cuts: b.cuts };
    }
    const pad = 60, lineH = 100 * S.lh, w = pick.max + pad * 2, hh = pick.n * lineH + pad * 2 + 30;
    const k = Math.min((maxW || 1400) / w, 1400 / hh);
    const c = document.createElement('canvas'); c.width = Math.ceil(w * k); c.height = Math.ceil(hh * k);
    const x = c.getContext('2d', { willReadFrequently: true });
    x.scale(k, k); x.fillStyle = S.block ? R.onColor(color) : color; x.textBaseline = 'alphabetic';
    let at = 0;
    pick.cuts.forEach((end, line) => {
      let left = pad;
      for (; at < end; at++) { setFont(x, at); x.fillText(words[at], left, pad + 80 + line * lineH); left += widths[at] + gap; }
    });
    const t = trim(c);
    if (!S.block || !t) return t;
    // Letters are solid, not cut through, so the block reads on any photo.
    const side = Math.round(Math.max(t.width, t.height) * 1.36), q = document.createElement('canvas'); q.width = q.height = side;
    const y = q.getContext('2d'); y.fillStyle = color; y.fillRect(0, 0, side, side);
    y.drawImage(t, Math.round((side - t.width) / 2), Math.round((side - t.height) / 2));
    return q;
  }
  function trim(c) {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, W = c.width, H = c.height;
    let l = W, r = -1, t = H, b = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 8) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; b = y; }
    if (r < 0) return null;
    const o = document.createElement('canvas'); o.width = r - l + 1; o.height = b - t + 1;
    o.getContext('2d').drawImage(c, l, t, o.width, o.height, 0, 0, o.width, o.height);
    return o;
  }

  const store = async (style, name, color, part) => {
    const c = draw(style, name, color, 1400);
    if (!c) throw new Error('Those characters cannot be drawn in this style. Try another name or style.');
    return (await F.Assets.add(new File([await F.canvasBlob(c, 'image/png')], `${MADE}-${part}.png`, { type: 'image/png' }), 'logo')).id;
  };
  const isMade = async (id) => { if (!id) return true; const a = await F.Assets.get(id); return !a || a.rec.name.startsWith(MADE); };

  /**
   * Opens the maker. o: { brand, brandColor?: hex, done() }
   * Saves the chosen logo as primary with an opposite-tone alternate and an
   * initials icon. An uploaded alternate or icon is never replaced.
   */
  async function logoMaker(o) {
    await R.loadFonts();
    const b = o.brand, tones = { light: ['Light', LIGHT], dark: ['Dark', INK] };
    if (R.parseHex(o.brandColor)) tones.brand = ['Brand color', o.brandColor];
    const st = { name: clean(b.byline || b.studioName), style: 'serif', tone: 'light' };
    const ground = (hex) => (R.luminance(hex) > 0.4 ? 'is-dark' : 'is-light');
    const grid = h('div', { class: 'mk-grid', role: 'radiogroup', 'aria-label': 'Logo style' });
    const note = h('p', { class: 'hint', role: 'status' });
    const cards = Object.keys(STYLES).map((key) => {
      const face = h('span', { class: 'mk-face', 'aria-hidden': 'true' });
      const input = h('input', { type: 'radio', name: 'mk-style', value: key, id: 'mk-' + key, class: 'sr-only', checked: key === st.style, onchange: () => (st.style = key) });
      grid.append(h('label', { class: 'mk-card' }, input, face, h('span', { class: 'mk-name' }, STYLES[key].name)));
      return { key, face };
    });
    let d = null;
    const redraw = () => {
      const color = tones[st.tone][1];
      cards.forEach(({ key, face }) => { const c = st.name && draw(key, st.name, color, 520); face.className = 'mk-face ' + ground(color); face.replaceChildren(...(c ? [c] : [])); });
      note.textContent = st.name ? 'Folio also saves the opposite tone as your alternate logo, and your initials as an icon.' : 'Type a name to see it in six styles.';
      if (d) d.querySelector('#mk-use').disabled = !st.name;
    };
    const name = h('input', { id: 'mk-name', type: 'text', maxlength: '120', autocomplete: 'off', value: st.name, placeholder: 'Studio or your own name', oninput: () => { st.name = clean(name.value); redraw(); } });
    const toneBtns = Object.keys(tones).map((t) => h('button', { type: 'button', class: 'seg-btn', id: 'mk-tone-' + t, 'aria-pressed': String(t === st.tone),
      onclick: () => { st.tone = t; toneBtns.forEach((x) => x.setAttribute('aria-pressed', String(x.id === 'mk-tone-' + t))); redraw(); } }, tones[t][0]));
    redraw();
    d = dialog({ title: 'Make a logo', wide: true, body: h('div', { class: 'stack' },
      h('div', { class: 'mk-top' },
        h('div', { class: 'field' }, h('label', { class: 'label', for: 'mk-name' }, 'Name on the logo'), name),
        h('div', { class: 'field' }, h('span', { class: 'label', id: 'mk-tone-l' }, 'Color'), h('div', { class: 'seg', role: 'group', 'aria-labelledby': 'mk-tone-l' }, toneBtns))),
      grid, note), actions: [{ label: 'Cancel' },
      { label: 'Use this logo', kind: 'primary', id: 'mk-use', disabled: !st.name, onClick: async (e) => {
        const btn = e.currentTarget || e.target; btn.disabled = true;
        const before = { logos: Object.assign({}, b.logos), logo: Object.assign({}, b.logo) };
        try {
          const color = tones[st.tone][1], other = R.luminance(color) > 0.4 ? INK : LIGHT, next = {};
          next.primary = await store(st.style, st.name, color, 'primary');
          if (await isMade(b.logos.alternate)) next.alternate = await store(st.style, st.name, other, 'alternate');
          if (await isMade(b.logos.icon)) next.icon = await store('block', st.name, color, 'icon');
          Object.assign(b.logos, next); b.logo.variant = 'primary'; b.logo.plate = false;
        } catch (err) { btn.disabled = false; note.textContent = err.message; return false; }
        o.done();
        toast('Logo added to your work.', { action: { label: 'Undo', fn: () => { Object.assign(b.logos, before.logos); Object.assign(b.logo, before.logo); o.done(); } } });
      } }] });
    setTimeout(() => (st.name ? grid.querySelector('input:checked') : name).focus(), 30);
  }
  F.logoMaker = logoMaker;
  F.logoMakerButton = (o, id, cls) => h('button', { type: 'button', class: cls || 'btn', id, onclick: () => logoMaker(o) }, icon('pen', 16), 'Make one for me');
})();
