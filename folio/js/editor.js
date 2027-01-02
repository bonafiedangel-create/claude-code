/* Editor: opens directly onto the work. Canvas stays visible while the
   buyer changes words, crop, type, colour and logo placement. */
(function () {
  const F = window.Folio, Host = window.FolioHost, R = window.FolioRender;
  const { S, W, h, icon, Save, toast, dialog } = F;
  const HIST = {}; // per-piece undo stacks, kept for the session
  const ORDER = { cover: 0, story: 1, quote: 2 };

  F.views.edit = (params) => {
    const w = W(), p = w.pieces.find((x) => x.id === params.id);
    if (!p) { setTimeout(() => F.go('desk'), 0); return h('div'); }
    if (S.mode === 'mine' && w.lastOpened !== p.id) { w.lastOpened = p.id; Save.touch(); }
    const Fm = R.FORMATS[p.format], sibs = w.pieces.filter((x) => x.setId === p.setId).sort((a, b) => ORDER[a.format] - ORDER[b.format]);
    const hist = (HIST[p.id] = HIST[p.id] || []);
    let lastKey = '', lastT = 0, info = null, guides = true;
    /* Carousels: 0 is the cover, 1… are the slides behind it. */
    const at = F.clamp(Number(params.slide) || 0, 0, p.slides.length), sl = at ? p.slides[at - 1] : null, T = sl || p;
    const rebuild = (o) => F.go('edit', Object.assign({ id: p.id, slide: at }, o || {}), { keepScroll: true });

    /* Undo: snapshot before each consequential edit (typing bursts count once). */
    const mark = (key) => {
      const now = Date.now();
      if (key !== lastKey || now - lastT > 1500) { hist.push(F.clone(p)); if (hist.length > 60) hist.shift(); undoBtn.disabled = false; }
      lastKey = key; lastT = now;
    };
    const changed = () => { p.updatedAt = Date.now(); Save.touch(); repaint(); syncAction(); };
    const undo = () => { const prev = hist.pop(); if (!prev) return; Object.keys(p).forEach((k) => delete p[k]); Object.assign(p, prev); p.updatedAt = Date.now(); Save.touch(); rebuild(); toast('Undone.'); };

    /* ── Stage ─────────────────────────────────────────────────────── */
    const canvas = h('canvas', { class: 'ed-canvas fmt-' + p.format, role: 'img', 'aria-label': `${Fm.label} preview: ${F.pieceName(p)}`, style: `aspect-ratio:${Fm.w}/${Fm.h}` });
    const notice = h('div', { class: 'ed-notice' });
    const advice = h('div', { class: 'ed-advice' });
    const scale = (window.devicePixelRatio || 1) > 1 ? 1 : 0.7;
    const repaint = async () => {
      const r = await F.paint(canvas, p, { scale, slide: at, guides: p.format === 'story' && guides });
      if (!r) return; info = r;
      notice.replaceChildren();
      if (!sl && p.layout === 'board') { if (!p.items.length) notice.append(h('p', { class: 'notice' }, h('strong', null, 'No items yet. '), 'Add up to eight. Product shots on white, or PNGs with a clear background, look best.')); else if (r.missingPhoto) notice.append(h('p', { class: 'notice is-bad' }, h('strong', null, 'An item was not found. '), 'Its file is no longer stored on this device. Remove it, or restore a backup.')); }
      else if (!sl && p.format !== 'quote' && !p.photo) notice.append(h('p', { class: 'notice' }, h('strong', null, 'Missing image. '), 'This piece is using a plain background until you choose a photo.'));
      else if (r.missingPhoto) notice.append(h('p', { class: 'notice is-bad' }, h('strong', null, 'Photo not found. '), 'The file for this piece is no longer stored on this device. Choose it again, or restore a backup.'));
      if (p.format === 'quote' && !p.quote.trim()) notice.append(h('p', { class: 'notice' }, h('strong', null, 'Quote missing. '), 'The grey line is a placeholder and would appear on an export.'));
      drawAdvice(r);
    };
    const drawAdvice = (r) => {
      advice.replaceChildren();
      const look = p.look, lid = look.logos[look.logo.variant] || look.logos.primary;
      if (!r.logoLow || !lid) return;
      const opts = [];
      const other = ['alternate', 'primary', 'icon'].find((v) => look.logos[v] && look.logos[v] !== lid);
      if (other) opts.push({ label: other === 'alternate' ? 'Use alternate logo' : `Use ${other} logo`, apply: (l) => { l.logo.variant = other; } });
      opts.push({ label: 'Add backing plate', apply: (l) => { l.logo.plate = true; } });
      advice.append(h('div', { class: 'advice' }, h('p', null, h('strong', null, 'Your logo is hard to see here. '), 'Preview a fix, then apply it.'),
        h('div', { class: 'advice-opts' }, opts.map((o) => {
          const l = F.clone(look); o.apply(l);
          return h('div', { class: 'advice-opt' }, F.thumb(p, 96, { look: l }),
            h('button', { type: 'button', class: 'btn small', onclick: () => { mark('logo-fix'); o.apply(p.look); changed(); rebuild(); } }, o.label));
        }))));
    };
    // Drag the photo to move its focal point.
    let drag = null;
    canvas.addEventListener('pointerdown', (e) => { if (!T.photo || !info || !info.photo) return; drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); mark('crop'); canvas.classList.add('is-dragging'); });
    canvas.addEventListener('pointermove', (e) => {
      if (!drag || !info || !info.photo) return;
      const m = info.photo, k = (p.layout === 'post' ? Fm.w / 148 : 1) * m.sw / canvas.clientWidth;
      const hx = m.sw / 2 / m.iw, hy = m.sh / 2 / m.ih;
      T.crop.x = F.clamp(F.clamp(T.crop.x, hx, 1 - hx) - ((e.clientX - drag.x) * k) / m.iw, hx, 1 - hx);
      T.crop.y = F.clamp(F.clamp(T.crop.y, hy, 1 - hy) - ((e.clientY - drag.y) * k) / m.ih, hy, 1 - hy);
      drag = { x: e.clientX, y: e.clientY };
      p.updatedAt = Date.now(); Save.touch(); repaint();
      const sx = document.getElementById('f-crop-x'), sy = document.getElementById('f-crop-y'); if (sx) sx.value = T.crop.x; if (sy) sy.value = T.crop.y;
    });
    const endDrag = () => { drag = null; canvas.classList.remove('is-dragging'); };
    canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);

    /* ── Controls ──────────────────────────────────────────────────── */
    const field = (id, label, el, hint) => h('div', { class: 'field' }, h('label', { class: 'label', for: id }, label), el, hint ? h('p', { class: 'hint' }, hint) : null);
    const text = (id, label, get, set, o) => {
      o = o || {};
      const el = h(o.area ? 'textarea' : 'input', Object.assign({ id, value: get(), maxlength: String(o.max || 200), placeholder: o.placeholder || '' }, o.area ? { rows: String(o.rows || 2) } : { type: 'text' }));
      el.addEventListener('input', () => { mark(id); set(el.value); changed(); if (o.after) o.after(el); });
      return field(id, label, el, o.hint);
    };
    const range = (id, label, min, max, step, get, set) => {
      const el = h('input', { id, type: 'range', min: String(min), max: String(max), step: String(step), value: get() });
      el.addEventListener('input', () => { mark(id); set(+el.value); changed(); });
      return field(id, label, el);
    };
    const seg = (label, opts, get, set, id) => h('div', { class: 'field' }, h('span', { class: 'label', id: id + '-l' }, label),
      h('div', { class: 'seg', role: 'group', 'aria-labelledby': id + '-l' }, opts.map(([k, l]) => h('button', { type: 'button', class: 'seg-btn', 'aria-pressed': String(get() === k),
        onclick: (e) => { mark(id); set(k); changed(); e.currentTarget.parentNode.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } }, l))));
    const check = (id, label, get, set) => { const el = h('input', { id, type: 'checkbox', checked: get() }); el.addEventListener('change', () => { mark(id); set(el.checked); changed(); }); return h('label', { class: 'check', for: id }, el, h('span', null, label)); };
    const group = (title, open, ...kids) => h('details', { class: 'group', open, 'data-group': title.toLowerCase() }, h('summary', null, title), h('div', { class: 'group-body' }, kids));

    const pickPhoto = () => F.filePicker('image/jpeg,image/png,image/webp', async (f) => {
      try { const rec = await F.Assets.add(f, 'photo'); mark('photo'); T.photo = rec.id; T.crop = { x: 0.5, y: 0.5, zoom: 1 }; changed(); rebuild(); toast('Photo added. Your original file is kept untouched.'); }
      catch (e) { toast(e.message, { kind: 'bad' }); }
    });
    const reusePhoto = async () => {
      const ids = [...new Set(w.pieces.flatMap((x) => [x.photo].concat(x.slides.map((s) => s.photo), x.items)).concat(w.ideas.map((i) => i.photo)).filter(Boolean))];
      const grid = h('div', { class: 'reuse-grid' });
      const d = dialog({ title: 'Reuse a photo', body: h('div', { class: 'stack' }, h('p', null, 'Photos already in this studio. Choosing one does not copy or change the original.'), grid), actions: [{ label: 'Cancel' }] });
      for (const id of ids) {
        const a = await F.Assets.get(id); if (!a) continue;
        grid.append(h('button', { type: 'button', class: 'reuse', 'aria-label': 'Use ' + (a.rec.name || 'photo'), onclick: () => { mark('photo'); T.photo = id; T.crop = { x: 0.5, y: 0.5, zoom: 1 }; changed(); d.close_(); rebuild(); } }, h('img', { src: a.url, alt: '' })));
      }
      if (!grid.children.length) grid.append(h('p', { class: 'hint' }, 'No photos yet.'));
    };

    const wordsKids = [];
    if (sl) {
      wordsKids.push(text('f-slide-title', 'Heading', () => sl.title, (v) => (sl.title = v), { area: true, rows: 2, max: 160, placeholder: 'One short heading' }),
        text('f-slide-body', 'Text', () => sl.body, (v) => (sl.body = v), { area: true, rows: 5, max: 700, placeholder: 'One point, in a sentence or two' }));
    } else if (p.format === 'quote') {
      wordsKids.push(text('f-quote', 'Quote or insight', () => p.quote, (v) => (p.quote = v), { area: true, rows: 3, max: 400, placeholder: 'Write the line you want people to keep.', hint: p.quote.trim() ? null : 'This card is built from your own words. Type them here.' }),
        text('f-attrib', 'Attribution', () => p.attribution, (v) => (p.attribution = v), { max: 100, placeholder: p.look.byline || 'Who said it' }));
    } else {
      wordsKids.push(text('f-title', 'Title', () => p.title, (v) => (p.title = v), { area: true, rows: 2, max: 160, placeholder: 'Your title' }),
        p.layout === 'classic' || p.layout === 'editorial' ? text('f-kicker', p.layout === 'editorial' ? 'Label in the corner' : 'Label above the title', () => p.kicker, (v) => (p.kicker = v), { max: 40, placeholder: 'Optional, e.g. New' }) : null,
        p.layout === 'editorial' || p.layout === 'board' ? text('f-sub', 'Line under the title', () => p.sub, (v) => (p.sub = v), { max: 140, placeholder: 'Optional' })
          : p.layout === 'guide' ? text('f-sub', 'Button text', () => p.sub, (v) => (p.sub = v), { max: 40, placeholder: 'Swipe' }) : null);
    }
    const count = h('span', { class: 'hint', id: 'cap-count' }, `${p.caption.length} characters`);
    const intros = [['bio', 'Short bio'], ['introScript', 'Spoken introduction'], ['businessIntro', 'Business introduction']].filter(([k]) => (w.brand[k] || '').trim());
    const capField = text('f-caption', 'Caption', () => p.caption, (v) => (p.caption = v), { area: true, rows: 4, max: 5000, placeholder: 'What goes with this post', after: (el) => (count.textContent = `${el.value.length} characters`) });
    const insert = h('select', { id: 'f-insert', 'aria-label': 'Insert a saved introduction into the caption', onchange: () => {
      const k = insert.value; insert.value = ''; if (!k) return;
      const ta = document.getElementById('f-caption'); mark('insert-intro');
      p.caption = (p.caption.trim() ? p.caption.trimEnd() + '\n\n' : '') + w.brand[k].trim(); ta.value = p.caption; count.textContent = `${p.caption.length} characters`; changed(); toast('Introduction inserted into the caption.');
    } }, h('option', { value: '' }, intros.length ? 'Insert saved introduction…' : 'No saved introductions yet'), intros.map(([k, l]) => h('option', { value: k }, l)));
    insert.disabled = !intros.length;
    if (!sl) wordsKids.push(capField, h('div', { class: 'row wrap' }, insert,
      h('button', { type: 'button', class: 'btn small', onclick: async () => { try { await navigator.clipboard.writeText(p.caption); toast('Caption copied.'); } catch (e) { const ta = document.getElementById('f-caption'); ta.focus(); ta.select(); toast('Select the caption and copy it.'); } } }, 'Copy caption'), count),
      text('f-byline', 'Byline on this piece', () => p.look.byline, (v) => (p.look.byline = v), { max: 120, placeholder: 'Name on your work' }));

    const photoKids = [];
    const post = p.layout === 'post';
    const board = p.layout === 'board' && !sl;
    if (board) {
      const grid = h('ul', { class: 'items', id: 'items' });
      p.items.forEach((id, i) => {
        const pic = h('span', { class: 'like-pic' });
        F.Assets.get(id).then((a) => { if (a) pic.append(h('img', { src: a.url, alt: `Item ${i + 1}` })); });
        const swap = () => { mark('items'); [p.items[i - 1], p.items[i]] = [p.items[i], p.items[i - 1]]; changed(); rebuild(); };
        grid.append(h('li', null, pic, h('button', { type: 'button', class: 'btn quiet small', disabled: !i, 'aria-label': `Move item ${i + 1} earlier`, onclick: swap }, 'Earlier'),
          h('button', { type: 'button', class: 'icon-btn', 'aria-label': `Remove item ${i + 1}`, onclick: () => { mark('items'); p.items.splice(i, 1); changed(); rebuild(); } }, icon('close', 16))));
      });
      photoKids.push(h('div', null, h('button', { type: 'button', class: 'btn', id: 'f-photo', disabled: p.items.length >= 8, onclick: () => F.pickMany(async (files) => {
        const room = 8 - p.items.length, got = [];
        for (const f of files.slice(0, room)) { try { got.push((await F.Assets.add(f, 'photo')).id); } catch (e) { toast(e.message, { kind: 'bad' }); } }
        if (files.length > room) toast('A board holds eight items. The rest were left out.');
        if (got.length) { mark('items'); p.items.push(...got); changed(); if (canvas.isConnected) rebuild(); }
      }) }, icon('photo', 16), 'Add items')), h('p', { class: 'hint' }, `${p.items.length} of 8. White backgrounds blend into a pale card; on a dark card, use PNGs with a clear background.`), grid);
    } else if (p.format !== 'quote' || post) {
      photoKids.push(h('div', { class: 'row wrap' },
        h('button', { type: 'button', class: 'btn', id: 'f-photo', onclick: pickPhoto }, icon('photo', 16), T.photo ? 'Replace photo' : sl ? 'Add a photo' : post ? 'Choose profile photo' : p.format === 'cover' ? 'Choose cover photo' : 'Choose photo'),
        h('button', { type: 'button', class: 'btn', onclick: reusePhoto }, 'Reuse a photo'),
        sl && sl.photo ? h('button', { type: 'button', class: 'btn quiet', onclick: () => { mark('photo'); sl.photo = null; changed(); rebuild(); } }, 'Remove photo') : null));
      if (post) photoKids.push(h('p', { class: 'hint' }, 'The round picture beside your name. Folio remembers it for your next post.'));
      if (T.photo) photoKids.push(
        h('p', { class: 'hint' }, 'Drag the photo on the canvas, or use the sliders. This crop belongs to this ' + (sl ? 'slide' : 'format') + ' only.'),
        range('f-crop-x', 'Focal point, left to right', 0, 1, 0.005, () => T.crop.x, (v) => (T.crop.x = v)),
        range('f-crop-y', 'Focal point, top to bottom', 0, 1, 0.005, () => T.crop.y, (v) => (T.crop.y = v)),
        range('f-zoom', 'Zoom', 1, 3, 0.01, () => T.crop.zoom, (v) => (T.crop.zoom = v)));
    }

    const layoutKids = [], Ls = R.LAYOUTS[p.format], BOX = [['paper', 'Paper'], ['ink', 'Ink'], ['accent', 'Accent']];
    if (!sl) layoutKids.push(seg('Style', Object.keys(Ls).map((k) => [k, Ls[k]]), () => p.layout, (v) => { if (v !== p.layout) { F.setLayout(p, v); setTimeout(rebuild, 0); } }, 'f-layout'));
    if (sl || p.slides.length || p.layout === 'board') layoutKids.push(seg(p.layout === 'board' && !sl ? 'Background' : 'Slide background', BOX, () => p.style, (v) => (p.style = v), 'f-slide-bg'));
    if (p.format === 'story' && p.layout !== 'classic') layoutKids.push(seg('Text position', [['top', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom']], () => p.textPos, (v) => (p.textPos = v), 'f-pos'));
    if (!sl && p.format === 'cover' && p.layout !== 'board') layoutKids.push(seg('Text position', [['top', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom']], () => p.textPos, (v) => (p.textPos = v), 'f-pos'));
    if (p.format === 'story') {
      if (p.layout === 'classic') layoutKids.push(seg('Text placement', [['bottom', 'Below photo'], ['top', 'Above photo'], ['overlay', 'Over photo']], () => p.textPos, (v) => (p.textPos = v), 'f-pos'));
      const g = h('input', { id: 'f-guides', type: 'checkbox', checked: guides }); g.addEventListener('change', () => { guides = g.checked; repaint(); });
      layoutKids.push(h('label', { class: 'check', for: 'f-guides' }, g, h('span', null, 'Show safe-area guides (never exported)')));
    }
    if (p.format === 'quote') layoutKids.push(seg('Card style', [['paper', 'Paper'], ['ink', 'Ink'], ['accent', 'Accent']], () => p.style, (v) => (p.style = v), 'f-style'));
    layoutKids.push(seg('Headline size', [['s', 'Small'], ['m', 'Medium'], ['l', 'Large']], () => p.size, (v) => (p.size = v), 'f-size'));
    layoutKids.push(seg('Type pairing', Object.keys(R.PAIRINGS).map((k) => [k, R.PAIRINGS[k].name]), () => p.look.pairing, (v) => (p.look.pairing = v), 'f-pair'));
    const swatches = w.brand.colors.filter((c) => R.parseHex(c.hex));
    layoutKids.push(h('div', { class: 'field' }, h('span', { class: 'label', id: 'f-acc-l' }, 'Accent color'),
      h('div', { class: 'swatches', role: 'group', 'aria-labelledby': 'f-acc-l' }, swatches.map((c) => h('button', { type: 'button', class: 'swatch-btn', 'aria-pressed': String(p.look.colors.accent.toUpperCase() === c.hex.toUpperCase()), title: `${c.name || 'Swatch'} ${c.hex}`,
        onclick: (e) => { mark('accent'); p.look.colors.accent = c.hex; changed(); e.currentTarget.parentNode.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } },
        h('span', { class: 'sw', style: `background:${c.hex}` }), h('span', null, c.name || c.hex))))));

    const look = p.look, hasLogo = !!(look.logos.primary || look.logos.alternate || look.logos.icon);
    const logoKids = hasLogo ? [
      seg('Which logo', [['primary', 'Primary'], ['alternate', 'Alternate'], ['icon', 'Icon']].filter(([k]) => look.logos[k]), () => (look.logos[look.logo.variant] ? look.logo.variant : 'primary'), (v) => (look.logo.variant = v), 'f-lv'),
      seg('Position', [['tl', 'Top left'], ['tr', 'Top right'], ['bl', 'Bottom left'], ['br', 'Bottom right']], () => look.logo.pos, (v) => (look.logo.pos = v), 'f-lp'),
      range('f-logo-scale', 'Size', 0.5, 2, 0.05, () => look.logo.scale, (v) => (look.logo.scale = v)),
      range('f-logo-margin', 'Margin', 24, 160, 2, () => look.logo.margin, (v) => (look.logo.margin = v)),
      check('f-plate', 'Backing plate behind the logo', () => look.logo.plate, (v) => (look.logo.plate = v))
    ] : [h('p', { class: 'hint' }, 'No logo on this piece. Add one in Brand, then choose Update selected drafts.'),
      h('button', { type: 'button', class: 'btn small', onclick: () => F.go('brand', { tab: 'logos' }) }, 'Open Brand → Logos')];

    const b = w.brand;
    const detailKids = [h('p', { class: 'hint' }, 'Only ticked details are drawn on this piece. Email and phone stay private unless you tick them.'),
      check('f-show-byline', 'Byline', () => look.show.byline, (v) => (look.show.byline = v)),
      look.website ? check('f-show-website', `Website · ${look.website}`, () => look.show.website, (v) => (look.show.website = v)) : null,
      look.handles ? check('f-show-handles', `Social handle · ${look.handles}`, () => look.show.handles, (v) => (look.show.handles = v)) : null,
      look.email ? check('f-show-email', `Email · ${look.email}`, () => look.show.email, (v) => (look.show.email = v)) : null,
      look.phone ? check('f-show-phone', `Phone · ${look.phone}`, () => look.show.phone, (v) => (look.show.phone = v)) : null,
      check('f-show-date', 'Scheduled date', () => p.showDate, (v) => (p.showDate = v))];

    const date = h('input', { id: 'f-date', type: 'date', value: p.date || '' });
    date.addEventListener('change', () => { mark('date'); p.date = F.validDate(date.value) ? date.value : null; changed(); });
    const schedKids = [field('f-date', 'Date for this piece', date),
      sibs.length > 1 ? h('button', { type: 'button', class: 'btn small', id: 'f-sched-all', onclick: () => {
        const start = F.validDate(date.value) ? date.value : F.addDays(F.today(), 1);
        sibs.forEach((s, i) => { s.date = F.addDays(start, [0, 1, 3][i] != null ? [0, 1, 3][i] : i); s.updatedAt = Date.now(); });
        Save.touch(); rebuild(); toast(`Set scheduled: ${sibs.map((s) => F.fmtShort(s.date)).join(', ')}.`);
      } }, 'Schedule all three from this date') : null,
      check('f-pin', 'Pin to my Desk', () => p.pinned, (v) => { w.pieces.forEach((x) => (x.pinned = false)); p.pinned = v; })];

    /* ── Slides ────────────────────────────────────────────────────── */
    const goSlide = (n) => F.go('edit', { id: p.id, slide: n }, { keepScroll: true });
    const strip = p.format === 'cover' ? h('div', { class: 'slide-strip', id: 'slides', role: 'group', 'aria-label': 'Slides in this carousel' },
      p.slides.length ? [0].concat(p.slides.map((_, i) => i + 1)).map((n) => h('button', { type: 'button', class: 'slide-btn', 'aria-current': n === at ? 'true' : null, 'aria-label': n ? `Slide ${n + 1}` : 'Cover', onclick: () => goSlide(n) }, F.thumb(p, 48, { slide: n }))) : null,
      p.slides.length < 9 ? h('button', { type: 'button', class: 'btn small', id: 'slide-add', onclick: () => { mark('slide-add'); p.slides.splice(at, 0, F.newSlide()); if (!at) p.slides.push(p.slides.shift()); changed(); goSlide(at ? at + 1 : p.slides.length); } }, icon('plus', 16), 'Add slide') : null) : null;
    const draftBtn = h('button', { type: 'button', class: 'btn small', id: 'slide-draft' }, 'Draft slides with Claude');
    const draftState = h('p', { class: 'hint', role: 'status', id: 'draft-state' }, 'Uses your title, brand voice and taste note. Your Claude usage applies.');
    let drafting = null;
    F.onLeave(() => drafting && drafting.abort());
    draftBtn.onclick = async () => {
      if (drafting) { drafting.abort(); return; }
      if (!p.title.trim()) { draftState.textContent = 'Add a title first, so the slides have a subject.'; return; }
      const ctl = drafting = new AbortController(); draftBtn.textContent = 'Stop'; draftState.textContent = 'Writing your slides. This can take a minute…';
      try {
        const got = await F.draftSlides(p, ctl.signal);
        if (!draftBtn.isConnected) return;
        if (!got || ctl.signal.aborted) { draftState.textContent = 'Stopped. Nothing changed.'; return; }
        const blank = (s) => !s.title.trim() && !s.body.trim() && !s.photo;
        mark('slide-draft'); p.slides = p.slides.filter((s) => !blank(s)).concat(got).slice(0, 9); changed(); rebuild();
        toast('Slides drafted. Check every line, and fill in anything in [brackets].', { ms: 8000, action: { label: 'Undo', fn: undo } });
      } catch (e) { draftState.textContent = e.message; }
      finally { drafting = null; draftBtn.textContent = 'Draft slides with Claude'; }
    };
    const moveSlide = (d) => { mark('slide-move'); const [x] = p.slides.splice(at - 1, 1); p.slides.splice(at - 1 + d, 0, x); changed(); goSlide(at + d); };
    const slideKids = sl ? [h('div', { class: 'row wrap' },
      h('button', { type: 'button', class: 'btn small', disabled: at === 1, onclick: () => moveSlide(-1) }, 'Move earlier'),
      h('button', { type: 'button', class: 'btn small', disabled: at === p.slides.length, onclick: () => moveSlide(1) }, 'Move later'),
      h('button', { type: 'button', class: 'btn quiet small', id: 'slide-del', onclick: () => { mark('slide-del'); p.slides.splice(at - 1, 1); changed(); goSlide(at - 1); toast('Slide removed.', { action: { label: 'Undo', fn: undo } }); } }, 'Remove slide'))]
      : [h('p', { class: 'hint' }, p.slides.length ? 'Choose a slide under the preview to edit it.' : 'Add slides to turn this cover into a carousel of up to 10.'), S.mode === 'mine' ? [h('div', null, draftBtn), draftState] : null];

    const panel = h('section', { class: 'ed-panel', 'aria-label': 'Edit this piece' },
      group('Words', true, wordsKids),
      p.format === 'cover' ? group(sl ? `Slide ${at + 1} of ${p.slides.length + 1}` : 'Slides', true, slideKids) : null,
      p.format !== 'quote' || post ? group(board ? 'Items' : 'Photo', true, photoKids) : null,
      group('Layout and type', true, layoutKids),
      sl || post ? null : group('Logo', false, logoKids),
      group('Public details', false, detailKids),
      group('Schedule', false, schedKids),
      h('div', { class: 'ed-foot' },
        h('button', { type: 'button', class: 'btn', id: 'f-export', onclick: () => exportDialog(p, rebuild) }, icon('download', 16), 'Export PNG'),
        h('button', { type: 'button', class: 'btn quiet', id: 'f-reset', title: 'Resets crop, layout, type, color and logo to your kit. Your words stay.', onclick: () => {
          mark('reset'); p.crop = { x: 0.5, y: 0.5, zoom: 1 }; p.style = 'paper'; F.setLayout(p, p.layout); p.size = 'm'; p.showDate = false; p.look = F.snapLook(w.brand); changed(); rebuild();
          toast('This format is back to your kit defaults. Your words stayed.', { action: { label: 'Undo', fn: undo } });
        } }, 'Reset this format'),
        S.mode === 'sample' ? h('button', { type: 'button', class: 'btn', id: 'use-layout', onclick: () => useLayout(p) }, 'Use this layout in my studio') : null));

    /* ── Top bar ───────────────────────────────────────────────────── */
    const undoBtn = h('button', { type: 'button', class: 'btn quiet small', id: 'ed-undo', disabled: !hist.length, onclick: undo }, icon('undo', 16), 'Undo');
    const actBtn = h('button', { type: 'button', class: 'btn primary', id: 'ed-action' });
    const focusField = (key) => {
      const map = { title: 'f-title', quote: 'f-quote', caption: 'f-caption', slide: 'f-slide-title' };
      if (at && !(key in { slide: 1, export: 1 })) return F.go('edit', { id: p.id, focus: key });
      if (key === 'photo' || key === 'items') { const b2 = document.getElementById('f-photo'); if (b2) { b2.closest('details').open = true; b2.focus(); b2.classList.add('is-guided'); b2.scrollIntoView({ block: 'center' }); } return; }
      if (key === 'slides') { const n = p.slides.findIndex((s) => !s.title.trim() && !s.body.trim() && !s.photo); if (n >= 0) F.go('edit', { id: p.id, slide: n + 1, focus: 'slide' }); return; }
      if (key === 'export') return exportDialog(p, rebuild);
      const el = document.getElementById(map[key]); if (!el) return;
      el.closest('details').open = true; el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'center' });
    };
    const syncAction = () => {
      const a = F.primaryAction(p);
      actBtn.textContent = a.label === 'Open piece' ? 'Export again' : a.label;
      actBtn.onclick = () => {
        if (a.focus === 'publish') { mark('publish'); p.publishedAt = Date.now(); changed(); rebuild(); toast('Marked published. Folio records this; it does not post for you.'); }
        else if (a.focus === null) exportDialog(p, rebuild);
        else focusField(a.focus);
      };
      stat.replaceChildren(F.statusPill(p));
    };
    const stat = h('span', { class: 'ed-status' });
    const tabs = h('div', { class: 'fmt-tabs', role: 'tablist', 'aria-label': 'Formats in this set' }, sibs.map((s) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(s.id === p.id), class: 'fmt-tab', id: 'tab-' + s.format,
      onclick: () => { if (s.id !== p.id) F.go('edit', { id: s.id }); } }, h('span', null, R.FORMATS[s.format].label), h('span', { class: 'fmt-size' }, R.FORMATS[s.format].size))));
    const bar = h('header', { class: 'ed-bar' },
      h('button', { type: 'button', class: 'btn quiet small', onclick: () => F.go('desk') }, icon('back', 16), 'Desk'),
      tabs, h('div', { class: 'ed-bar-end' }, stat, undoBtn, actBtn));

    const key = (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && !/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) { e.preventDefault(); undo(); } };
    document.addEventListener('keydown', key); F.onLeave(() => document.removeEventListener('keydown', key));
    const vv = window.visualViewport;
    if (vv) { const kb = () => document.body.classList.toggle('kb-open', vv.height < window.innerHeight - 140); vv.addEventListener('resize', kb); F.onLeave(() => { vv.removeEventListener('resize', kb); document.body.classList.remove('kb-open'); }); }

    syncAction(); repaint();
    if (params.focus) setTimeout(() => focusField(params.focus), 60);
    return h('div', { class: 'editor' }, bar,
      h('div', { class: 'ed-body' },
        h('section', { class: 'ed-stage', 'aria-label': 'Preview' }, h('div', { class: 'ed-canvas-wrap' }, canvas), strip,
          h('p', { class: 'stage-cap' }, `${sl ? `Slide ${at + 1}` : Fm.label} · ${Fm.size}${p.sample ? ' · sample' : ''}`), notice, advice),
        panel));
  };

  /* Copy a sample composition into the buyer's own studio, leaving the
     sample's words, photos and identity behind. */
  function useLayout(src) {
    S.mode = 'mine'; S.sample = null;
    const n = F.newPiece(src.format, { textPos: src.textPos, size: src.size, style: src.style, layout: src.layout, slides: src.slides.map(() => F.newSlide()), crop: F.clone(src.crop) });
    n.look.logo.pos = src.look.logo.pos; n.look.logo.scale = src.look.logo.scale; n.look.logo.margin = src.look.logo.margin;
    n.look.pairing = src.look.pairing; n.sample = false;
    S.mine.pieces.push(n); Save.touch(); F.applyWorkspaceTheme();
    F.go('edit', { id: n.id, focus: src.format === 'quote' ? 'quote' : 'title' });
    toast('Layout copied to your studio. The sample’s words, photos and identity stayed behind.');
  }

  /* ── Export ──────────────────────────────────────────────────────── */
  function fileName(p) {
    const who = F.slug(p.look.byline || F.CFG.kitName);
    return `${who}_${p.date || 'undated'}_${p.format}_${F.slug(F.pieceName(p))}.png`;
  }
  async function renderFull(p, slide) {
    const c = document.createElement('canvas');
    await F.paint(c, p, { scale: 1, slide: slide || 0, guides: false });
    return F.canvasBlob(c, 'image/png');
  }
  F.renderFull = renderFull; F.fileName = fileName;

  function exportDialog(p, after) {
    const Fm = R.FORMATS[p.format], n = 1 + p.slides.length, l = p.look;
    const names = n === 1 ? [fileName(p)] : Array.from({ length: n }, (_, i) => fileName(p).replace(/\.png$/, `_${String(i + 1).padStart(2, '0')}.png`)), name = names[0], what = n === 1 ? name : `${n} images`;
    const shown = [l.show.byline && l.byline && 'byline', l.show.website && l.website && 'website', l.show.handles && l.handles && 'social handle', l.show.email && l.email && 'email', l.show.phone && l.phone && 'phone', p.showDate && p.date && 'date'].filter(Boolean);
    const hidden = [!l.show.email && l.email && 'email', !l.show.phone && l.phone && 'phone', !l.show.website && l.website && 'website', !l.show.handles && l.handles && 'social handle'].filter(Boolean);
    const img = h('img', { class: 'export-img', alt: `Export preview of ${F.pieceName(p)}` });
    const state = h('p', { class: 'export-state', role: 'status', id: 'export-state' }, 'Preparing preview…');
    const bar = h('div', { class: 'progress', hidden: true }, h('span'));
    let blobs = [], urls = [], saved = 0;
    const film = h('div', { class: 'export-film', role: 'group', 'aria-label': 'Slides' });
    const todo = F.todo(p).filter((t) => t.key !== 'caption');
    const body = h('div', { class: 'export' }, h('div', { class: 'stack' }, h('div', { class: 'export-fig' }, img), n > 1 ? film : null),
      h('div', { class: 'stack' },
        h('dl', { class: 'facts' }, h('dt', null, 'File'), h('dd', { class: 'mono' }, n > 1 ? `${name} to ${String(n).padStart(2, '0')}` : name), h('dt', null, 'Size'), h('dd', null, `${Fm.size} px · PNG`),
          h('dt', null, 'Shows'), h('dd', null, shown.length ? shown.join(', ') : 'no personal details'),
          hidden.length ? [h('dt', null, 'Kept private'), h('dd', null, hidden.join(', '))] : null),
        todo.length ? h('p', { class: 'notice' }, h('strong', null, 'Check before exporting: '), todo.map((t) => t.short).join(', ') + '.') : null,
        bar, state));
    const d = dialog({ title: 'Review export', wide: true, body, onClose: () => { urls.forEach((u) => setTimeout(() => URL.revokeObjectURL(u), 500)); }, actions: [
      { label: 'Close' },
      { label: n > 1 ? `Export ${n} images` : 'Export PNG', kind: 'primary', id: 'export-go', stay: true, disabled: true, onClick: async (e) => {
        const btn = e.currentTarget; btn.disabled = true; bar.hidden = false; state.dataset.state = 'busy';
        state.textContent = `Rendering ${Fm.size}…`;
        try {
          const list = blobs.map((b, i) => ({ name: names[i], blob: b })).slice(saved), from = saved;
          const res = n === 1 ? { result: await Host.saveFile(name, blobs[0]), done: 0 } : await Host.saveFiles(list, (i) => { state.textContent = `Saving image ${from + i + 1} of ${n}…`; });
          const r = res.result; saved = n === 1 || r === 'saved' || r === 'shared' ? 0 : from + res.done;
          bar.hidden = true;
          if (r === 'saved' || r === 'shared') {
            p.exportedAt = Date.now(); p.updatedAt = Date.now(); Save.touch(); F.lastExport = { name, blob: blobs[0] };
            state.dataset.state = 'done';
            state.textContent = r === 'shared' ? `Export complete. ${what} ${n > 1 ? 'were' : 'was'} handed to your share sheet.` : `Export complete. ${what} ${n > 1 ? 'were' : 'was'} saved to your downloads.`;
            btn.textContent = 'Export again'; btn.disabled = false;
            if (after) d.addEventListener('close', () => { if (S.route === 'edit' && S.params.id === p.id) after(); }, { once: true });
          } else if (saved) { state.dataset.state = ''; state.textContent = `Saved ${saved} of ${n} images. Press Export to carry on from image ${saved + 1}.`; btn.textContent = `Export the other ${n - saved}`; btn.disabled = false; }
          else if (r === 'declined') { state.dataset.state = ''; state.textContent = 'Export cancelled. Nothing was saved.'; btn.disabled = false; }
          else if (r === 'busy') { state.dataset.state = ''; state.textContent = 'Another save is still open. Finish it, then try again.'; btn.disabled = false; }
          else { state.dataset.state = 'bad'; state.textContent = 'This view cannot save files directly. Press and hold (or right-click) the image to save it, or open Folio in a browser.'; }
        } catch (err) { bar.hidden = true; state.dataset.state = 'bad'; state.textContent = 'The export failed. Your draft is unchanged. Try again.'; btn.disabled = false; }
      } }] });
    (async () => { const out = []; for (let i = 0; i < n; i++) out.push(await renderFull(p, i)); return out; })().then((bs) => {
      blobs = bs; urls = bs.map((b) => URL.createObjectURL(b)); img.src = urls[0];
      if (n > 1) film.replaceChildren(...urls.map((u, i) => h('button', { type: 'button', class: 'slide-btn', 'aria-label': `Show image ${i + 1}`, 'aria-current': i ? null : 'true', onclick: (e) => { img.src = u; film.querySelectorAll('button').forEach((b) => b.removeAttribute('aria-current')); e.currentTarget.setAttribute('aria-current', 'true'); } }, h('img', { src: u, alt: '' }))));
      state.textContent = n > 1 ? `Ready. ${n} images, each ${Fm.size}.` : `Ready. This is the exact ${Fm.size} file.`;
      const go = d.querySelector('#export-go'); if (go) go.disabled = false;
    }).catch(() => { state.dataset.state = 'bad'; state.textContent = 'The preview could not be rendered. Close this and try again.'; });
  }
  F.exportDialog = exportDialog;
})();
