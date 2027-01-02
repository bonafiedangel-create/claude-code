/* Brand kit and Help. */
(function () {
  const F = window.Folio, Host = window.FolioHost, R = window.FolioRender, Store = window.FolioStore;
  const { CFG, S, W, h, icon, Save, toast, dialog } = F;
  const N = Host.Narrator;
  let lastTab = 'identity', lastFmt = 'cover';

  F.views.brand = (params) => {
    const w = W(), b = w.brand;
    if (params && params.tab) lastTab = params.tab;
    const own = F.featured(w);
    const set = own ? w.pieces.filter((x) => x.setId === own.setId) : [];
    const pieceFor = (fmt) => set.find((x) => x.format === fmt) || (own && own.format === fmt ? own : null) || F.Sample.previewPiece(null, { format: fmt, id: 'preview-' + fmt, textPos: 'bottom' });
    const canvas = h('canvas', { class: 'brand-canvas', role: 'img', 'aria-label': 'Your kit on a real piece' });
    const cap = h('p', { class: 'stage-cap' });
    const pendingHost = h('div');
    const repaint = () => {
      const p = pieceFor(lastFmt), Fm = R.FORMATS[lastFmt];
      canvas.style.aspectRatio = `${Fm.w}/${Fm.h}`;
      const look = F.snapLook(b);
      if (p.format === 'quote' && !p.sample) look.logo.pos = p.look.logo.pos;
      F.paint(canvas, p, { scale: 0.6, look });
      cap.textContent = `${Fm.label} · ${String(p.id).startsWith('preview') ? 'sample content, your kit' : F.pieceName(p)}`;
    };
    const drawPending = () => {
      pendingHost.replaceChildren();
      if (!w.kitPending || !w.pieces.length) return;
      pendingHost.append(h('div', { class: 'pending', role: 'status' },
        h('p', null, h('strong', null, 'Your kit changed. '), 'Existing pieces keep their look until you decide.'),
        h('div', { class: 'row wrap' },
          h('button', { type: 'button', class: 'btn small', id: 'kit-future', onclick: () => { w.kitPending = false; Save.touch(); drawPending(); toast('New drafts will use the updated kit. Existing pieces are unchanged.'); } }, 'Use for future drafts'),
          h('button', { type: 'button', class: 'btn small', id: 'kit-update', onclick: updateDrafts }, 'Update selected drafts…'))));
    };
    const changed = (lookChange) => {
      if (lookChange !== false && w.pieces.length && !w.kitPending) { w.kitPending = true; drawPending(); }
      Save.touch(); repaint(); F.applyWorkspaceTheme();
    };
    const updateDrafts = () => {
      const fresh = F.snapLook(b), picks = new Map();
      const rows = w.pieces.map((p) => {
        const done = !F.unfinished(p); picks.set(p.id, !done);
        const cb = h('input', { type: 'checkbox', id: 'upd-' + p.id, checked: !done, onchange: () => picks.set(p.id, cb.checked) });
        return h('li', { class: 'upd-row' }, cb, h('label', { for: 'upd-' + p.id, class: 'upd-label' },
          h('span', { class: 'upd-pair' }, F.thumb(p, 60), icon('arrow', 16), F.thumb(p, 60, { look: fresh })),
          h('span', null, h('span', { class: 'upd-title' }, F.pieceName(p)), h('span', { class: 'hint' }, `${R.FORMATS[p.format].label} · ${F.status(p).label}${done ? ' · finished, left alone unless ticked' : ''}`))));
      });
      dialog({ title: 'Update selected drafts', wide: true, body: h('div', { class: 'stack' },
        h('p', null, 'Each row shows the piece now and with the updated kit. Words, photos and crops do not change. Per-piece color, type and logo choices are replaced by the kit.'), h('ul', { class: 'upd-list' }, rows)),
        actions: [{ label: 'Cancel' }, { label: 'Update ticked drafts', kind: 'primary', id: 'upd-go', onClick: () => {
          let n = 0; w.pieces.forEach((p) => { if (picks.get(p.id)) { p.look = F.snapLook(b); p.updatedAt = Date.now(); n++; } });
          w.kitPending = false; Save.touch(); drawPending(); toast(`${n} ${n === 1 ? 'piece' : 'pieces'} updated to the new kit.`);
        } }] });
    };

    /* field helpers */
    const text = (id, label, get, set, o) => {
      o = o || {};
      const el = h(o.area ? 'textarea' : 'input', Object.assign({ id, value: get() || '', maxlength: String(o.max || 200), placeholder: o.placeholder || '', autocomplete: o.auto || 'off' }, o.area ? { rows: String(o.rows || 3) } : { type: o.type || 'text' }));
      el.addEventListener('input', () => { set(el.value); changed(o.look); });
      return h('div', { class: 'field' }, h('label', { class: 'label', for: id }, label), el, o.hint ? h('p', { class: 'hint' }, o.hint) : null, o.extra || null);
    };
    const check = (id, label, get, set, look) => { const el = h('input', { id, type: 'checkbox', checked: get() }); el.addEventListener('change', () => { set(el.checked); changed(look); }); return h('label', { class: 'check', for: id }, el, h('span', null, label)); };
    const seg = (id, label, opts, get, set) => h('div', { class: 'field' }, h('span', { class: 'label', id: id + '-l' }, label),
      h('div', { class: 'seg', role: 'group', 'aria-labelledby': id + '-l' }, opts.map(([k, l]) => h('button', { type: 'button', class: 'seg-btn', 'aria-pressed': String(get() === k),
        onclick: (e) => { set(k); changed(); e.currentTarget.parentNode.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === e.currentTarget))); } }, l))));
    const range = (id, label, min, max, step, get, set) => { const el = h('input', { id, type: 'range', min: String(min), max: String(max), step: String(step), value: get() }); el.addEventListener('input', () => { set(+el.value); changed(); }); return h('div', { class: 'field' }, h('label', { class: 'label', for: id }, label), el); };
    const fg = (title, ...kids) => h('fieldset', { class: 'fg' }, h('legend', null, title), kids);

    /* ── Identity & introductions ──────────────────────────────────── */
    const tabIdentity = () => {
      const listen = h('button', { type: 'button', class: 'btn small', onclick: async () => {
        if (N.state !== 'idle') { N.stop(); return; }
        if (!b.introScript.trim()) { toast('Write your introduction first.'); return; }
        const r = await N.speak(b.introScript); if (r === 'unavailable') toast('Audio isn’t available here. Your script is saved in writing.');
      } }, icon('sound', 16), 'Hear it read aloud');
      return [
        fg('Names',
          text('b-pref', 'What Folio calls you', () => w.profile.preferredName, (v) => (w.profile.preferredName = v), { max: 60, look: false, auto: 'given-name', hint: 'Used only to greet you. Never placed on your work.' }),
          text('b-studio', 'Studio or business name', () => b.studioName, (v) => (b.studioName = v), { look: false, auto: 'organization' }),
          text('b-byline', 'Public byline', () => b.byline, (v) => (b.byline = v), { hint: 'The name printed on your pieces.' }),
          text('b-tagline', 'Tagline', () => b.tagline, (v) => (b.tagline = v), { look: false })),
        fg('Where to find you',
          text('b-web', 'Website', () => b.website, (v) => (b.website = v), { placeholder: 'yourstudio.com' }),
          text('b-handles', 'Social handles', () => b.handles, (v) => (b.handles = v), { placeholder: '@yourstudio' }),
          text('b-email', 'Email', () => b.email, (v) => (b.email = v), { type: 'email', hint: 'Private unless you tick it below.' }),
          text('b-phone', 'Phone', () => b.phone, (v) => (b.phone = v), { type: 'tel', hint: 'Private unless you tick it below.' })),
        fg('Show on exports', h('p', { class: 'hint' }, 'Only ticked details are drawn on new pieces. Each piece can override this in its editor.'),
          check('b-show-byline', 'Byline', () => b.show.byline, (v) => (b.show.byline = v)),
          check('b-show-web', 'Website', () => b.show.website, (v) => (b.show.website = v)),
          check('b-show-handles', 'Social handles', () => b.show.handles, (v) => (b.show.handles = v)),
          check('b-show-email', 'Email', () => b.show.email, (v) => (b.show.email = v)),
          check('b-show-phone', 'Phone', () => b.show.phone, (v) => (b.show.phone = v))),
        fg('Introductions', h('p', { class: 'hint' }, 'Write these once. Insert any of them into a caption from the editor.'),
          text('b-bio', 'Short bio', () => b.bio, (v) => (b.bio = v), { area: true, max: 600, look: false }),
          text('b-script', 'Spoken or on-camera introduction', () => b.introScript, (v) => (b.introScript = v), { area: true, rows: 4, max: 1500, look: false, extra: listen }),
          text('b-biz', 'Business introduction', () => b.businessIntro, (v) => (b.businessIntro = v), { area: true, rows: 4, max: 1500, look: false }))
      ];
    };

    /* ── Logos ─────────────────────────────────────────────────────── */
    const tabLogos = () => {
      const slot = (key, label, hint) => {
        const tiles = h('div', { class: 'logo-tiles' });
        const draw = async () => {
          tiles.replaceChildren();
          const a = await F.Assets.get(b.logos[key]);
          const photo = await F.Assets.get((own && own.photo) || 's:atl');
          [['On light', 'light'], ['On dark', 'dark'], ['On a photo', 'photo']].forEach(([l, k]) => tiles.append(h('figure', { class: 'logo-tile is-' + k, style: k === 'photo' && photo ? `background-image:url("${photo.url}")` : null },
            a ? h('img', { src: a.url, alt: `${label} ${l.toLowerCase()}` }) : h('span', { class: 'hint' }, 'Empty'), h('figcaption', null, l))));
        };
        draw();
        const pick = () => F.filePicker('image/png,image/svg+xml,image/webp,.svg', async (f) => {
          try { b.logos[key] = (await F.Assets.add(f, 'logo')).id; changed(); F.refresh(); toast(`${label} added. Proportions are always preserved.`); } catch (e) { toast(e.message, { kind: 'bad' }); }
        });
        return h('div', { class: 'logo-slot' }, h('div', { class: 'slot-head' }, h('h3', null, label), h('div', { class: 'row' },
          key === 'primary' ? F.logoMakerButton({ brand: b, brandColor: (b.colors.find((c) => c.role === 'primary') || {}).hex, done: () => { changed(); F.refresh(); } }, 'logo-make', 'btn small') : null,
          h('button', { type: 'button', class: 'btn small', id: 'logo-' + key, onclick: pick }, b.logos[key] ? 'Replace' : 'Add file'),
          b.logos[key] ? h('button', { type: 'button', class: 'btn quiet small', onclick: () => { b.logos[key] = null; if (b.logo.variant === key) b.logo.variant = 'primary'; changed(); F.refresh(); } }, 'Remove') : null)),
          h('p', { class: 'hint' }, hint), tiles);
      };
      return [
        fg('Logo files', slot('primary', 'Primary logo', 'Transparent PNG or SVG, or a logo Folio sets from your name. SVGs are cleaned of scripts and links before use.'),
          slot('alternate', 'Alternate logo', 'A light or dark version for backgrounds where the primary disappears.'),
          slot('icon', 'Icon', 'A compact mark for tight spaces.')),
        fg('Placement on new pieces',
          seg('b-lv', 'Logo to use', [['primary', 'Primary'], ['alternate', 'Alternate'], ['icon', 'Icon']].filter(([k]) => k === 'primary' || b.logos[k]), () => b.logo.variant, (v) => (b.logo.variant = v)),
          seg('b-lp', 'Position', [['tl', 'Top left'], ['tr', 'Top right'], ['bl', 'Bottom left'], ['br', 'Bottom right']], () => b.logo.pos, (v) => (b.logo.pos = v)),
          range('b-lscale', 'Scale', 0.5, 2, 0.05, () => b.logo.scale, (v) => (b.logo.scale = v)),
          range('b-lmargin', 'Margin', 24, 160, 2, () => b.logo.margin, (v) => (b.logo.margin = v)),
          check('b-plate', 'Backing plate behind the logo', () => b.logo.plate, (v) => (b.logo.plate = v)))
      ];
    };

    /* ── Colors ────────────────────────────────────────────────────── */
    const tabColors = () => {
      const rgbStr = (hex) => { const c = R.parseHex(hex); return c ? `${c.r}, ${c.g}, ${c.b}` : ''; };
      const row = (c) => {
        const id = 'c-' + c.id;
        const chipHost = h('div', { class: 'chip-host' });
        const hex = h('input', { id: id + '-hex', type: 'text', class: 'mono', value: c.hex || '', maxlength: '7', placeholder: '#RRGGBB', spellcheck: 'false' });
        const rgb = h('input', { id: id + '-rgb', type: 'text', class: 'mono', value: rgbStr(c.hex), maxlength: '13', placeholder: 'R, G, B', spellcheck: 'false' });
        const setHex = (v, from) => { c.hex = v; if (from !== 'hex') hex.value = v; if (from !== 'rgb') rgb.value = rgbStr(v); drawChip(); changed(!!c.role); };
        const drawChip = () => {
          chipHost.replaceChildren();
          if (R.parseHex(c.hex)) {
            const col = h('input', { id: id + '-col', type: 'color', value: c.hex.toLowerCase(), 'aria-label': `Screen preview for ${c.name || 'this swatch'}` });
            col.addEventListener('input', () => setHex(col.value.toUpperCase(), 'col'));
            chipHost.append(col);
          } else {
            chipHost.append(h('span', { class: 'chip-none', role: 'img', 'aria-label': 'No screen color yet' }),
              h('button', { type: 'button', class: 'btn small', id: id + '-add', onclick: () => { hex.closest('.c-screen').hidden = false; hex.focus(); } }, 'Add screen color'));
          }
        };
        hex.addEventListener('input', () => { const p = R.parseHex(hex.value); if (p) setHex(R.toHex(p), 'hex'); else if (!hex.value.trim() && c.hex) { c.hex = ''; rgb.value = ''; drawChip(); changed(!!c.role); } });
        rgb.addEventListener('input', () => { const m = rgb.value.match(/^\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*$/); if (m && m.slice(1).every((n) => +n <= 255)) setHex(R.toHex({ r: +m[1], g: +m[2], b: +m[3] }), 'rgb'); });
        const name = h('input', { id: id + '-name', type: 'text', value: c.name, maxlength: '60', placeholder: 'Swatch name' }); name.addEventListener('input', () => { c.name = name.value; changed(false); });
        const pan = h('input', { id: id + '-pan', type: 'text', value: c.pantone, maxlength: '60', placeholder: 'e.g. PANTONE 186 C' }); pan.addEventListener('input', () => { c.pantone = pan.value; changed(false); });
        const role = h('select', { id: id + '-role' }, [['', 'No role'], ['primary', 'Primary'], ['accent', 'Accent'], ['background', 'Background'], ['text', 'Text']].map(([k, l]) => h('option', { value: k, selected: c.role === k }, l)));
        role.addEventListener('change', () => { if (role.value) b.colors.forEach((x) => { if (x !== c && x.role === role.value) x.role = ''; }); c.role = role.value; changed(); F.refresh(); });
        drawChip();
        return h('li', { class: 'c-row', 'data-id': c.id },
          h('div', { class: 'c-chip' }, h('span', { class: 'label' }, 'Screen preview'), chipHost),
          h('div', { class: 'c-fields' },
            h('div', { class: 'field' }, h('label', { class: 'label', for: id + '-name' }, 'Name'), name),
            h('div', { class: 'field' }, h('label', { class: 'label', for: id + '-role' }, 'Role'), role),
            h('div', { class: 'field' }, h('label', { class: 'label', for: id + '-pan' }, 'Pantone reference'), pan),
            h('div', { class: 'c-screen', hidden: !R.parseHex(c.hex) },
              h('div', { class: 'field' }, h('label', { class: 'label', for: id + '-hex' }, 'HEX'), hex),
              h('div', { class: 'field' }, h('label', { class: 'label', for: id + '-rgb' }, 'RGB'), rgb))),
          h('button', { type: 'button', class: 'icon-btn', 'aria-label': `Remove ${c.name || 'swatch'}`, onclick: () => { const i = b.colors.indexOf(c); b.colors.splice(i, 1); changed(!!c.role); F.refresh(); toast('Swatch removed.', { action: { label: 'Undo', fn: () => { b.colors.splice(i, 0, c); changed(!!c.role); F.refresh(); } } }); } }, icon('close', 18)));
      };
      const add = (o) => { const c = Object.assign({ id: F.uid(), name: '', hex: '', pantone: '', role: '' }, o); b.colors.push(c); changed(false); F.refresh(); setTimeout(() => { const el = document.getElementById(`c-${c.id}-${o.hex ? 'name' : 'pan'}`); if (el) el.focus(); }, 40); };
      return [fg('Swatches',
        h('p', { class: 'hint' }, 'A Pantone reference and its screen color are two separate values. The reference is saved exactly as you type it; the screen color is the HEX or RGB you approve. Folio does not look up or convert Pantone colors.'),
        h('ul', { class: 'c-list' }, b.colors.map(row)),
        h('div', { class: 'row wrap' }, h('button', { type: 'button', class: 'btn small', id: 'c-add', onclick: () => add({ hex: '#888888', name: 'New swatch' }) }, icon('plus', 16), 'Add swatch'),
          h('button', { type: 'button', class: 'btn small', id: 'c-add-pantone', onclick: () => add({}) }, icon('plus', 16), 'Add Pantone reference')))];
    };

    /* ── Typography & voice ────────────────────────────────────────── */
    const tabType = () => {
      const title = (own && own.title) || 'After the Light';
      const para = b.voice.example.trim() || 'Switch it on at four. Notice the room slow down, and the day decide it is finished.';
      return [
        fg('Headline and body pairing', h('div', { class: 'pairs', role: 'radiogroup', 'aria-label': 'Type pairing' }, Object.keys(R.PAIRINGS).map((k) => {
          const pr = R.PAIRINGS[k];
          const rb = h('input', { type: 'radio', name: 'pairing', id: 'pair-' + k, value: k, checked: b.pairing === k, class: 'sr-only' });
          rb.addEventListener('change', () => { b.pairing = k; changed(); });
          return h('label', { class: 'pair', for: 'pair-' + k }, rb,
            h('span', { class: 'pair-name' }, pr.name, h('span', { class: 'hint' }, ' · ' + pr.note)),
            h('span', { class: 'pair-head', style: `font-family:${pr.head.family};font-weight:${pr.head.weight};letter-spacing:${pr.head.track}em;font-size:${(2.1 * pr.head.scale).toFixed(2)}rem` }, title),
            h('span', { class: 'pair-body', style: `font-family:${pr.body.family};font-weight:${pr.body.weight}` }, para));
        }))),
        fg('Voice',
          text('b-tone', 'Tone', () => b.voice.tone, (v) => (b.voice.tone = v), { look: false, placeholder: 'e.g. Warm, plain-spoken, a little dry' }),
          text('b-phrases', 'Preferred phrases', () => b.voice.phrases, (v) => (b.voice.phrases = v), { area: true, look: false, max: 1000 }),
          text('b-example', 'Example copy', () => b.voice.example, (v) => (b.voice.example = v), { area: true, look: false, max: 1500, hint: 'Shown in the pairing previews above.' }))
      ];
    };

    const TABS = [['identity', 'Identity & introductions', tabIdentity], ['logos', 'Logos', tabLogos], ['colors', 'Colors', tabColors], ['type', 'Typography & voice', tabType]];
    const cur = TABS.find((t) => t[0] === lastTab) || TABS[0];
    const fmtTabs = h('div', { class: 'seg', role: 'group', 'aria-label': 'Preview format' }, ['cover', 'story', 'quote'].map((k) => h('button', { type: 'button', class: 'seg-btn', 'aria-pressed': String(lastFmt === k),
      onclick: (e) => { lastFmt = k; repaint(); e.currentTarget.parentNode.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === e.currentTarget))); } }, R.FORMATS[k].label)));
    const preview = h('aside', { class: 'brand-preview', id: 'brand-preview', 'aria-label': 'Live preview' }, h('div', { class: 'brand-canvas-wrap' }, canvas), cap, fmtTabs);
    const controls = h('div', { class: 'brand-controls' }, cur[2]());
    // On phones the preview sits directly below whichever control group is active.
    const mq = window.matchMedia('(max-width: 899px)');
    const dock = (group) => { if (mq.matches && group && preview.previousElementSibling !== group) group.after(preview); };
    controls.addEventListener('focusin', (e) => dock(e.target.closest('.fg')));
    controls.addEventListener('pointerdown', (e) => dock(e.target.closest('.fg')));
    const layout = h('div', { class: 'brand-body' }, controls, preview);
    if (mq.matches) { const first = controls.querySelector('.fg'); if (first) first.after(preview); }

    const sheet = async () => {
      const [primary, alternate, ic, photo] = await Promise.all([F.Assets.get(b.logos.primary), F.Assets.get(b.logos.alternate), F.Assets.get(b.logos.icon), F.Assets.get((own && own.photo) || 's:atl')]);
      await R.loadFonts();
      const details = [['Byline', b.show.byline && b.byline], ['Website', b.show.website && b.website], ['Social', b.show.handles && b.handles], ['Email', b.show.email && b.email], ['Phone', b.show.phone && b.phone]].filter((d) => d[1]);
      const c = document.createElement('canvas');
      R.drawBrandSheet(c, b, { primary: primary && primary.img, alternate: alternate && alternate.img, icon: ic && ic.img, photo: photo && photo.img },
        { details, specimen: (own && own.title) || b.tagline || b.studioName || 'After the Light', footer: `Brand reference sheet · ${b.studioName || b.byline || 'Studio'} · exported ${F.fmtLong(F.today())}` });
      const blob = await F.canvasBlob(c, 'image/png'), name = `brand-sheet_${F.slug(b.studioName || b.byline || 'studio')}.png`;
      F.lastSheet = { name, blob };
      const r = await Host.saveFile(name, blob);
      toast(r === 'saved' || r === 'shared' ? `Brand sheet saved as ${name}.` : r === 'declined' ? 'Brand sheet export cancelled.' : 'This view cannot save files directly. Open Folio in a browser to save the brand sheet.', { kind: r === 'unavailable' ? 'bad' : '' });
    };

    repaint(); drawPending();
    return h('div', { class: 'brand' },
      h('header', { class: 'brand-head' },
        h('div', null, h('p', { class: 'eyebrow' }, 'Brand'), h('h1', { class: 'display small' }, b.studioName || 'Your brand kit')),
        h('div', { class: 'brand-switches' },
          check('b-apply', 'Apply to my content', () => b.applyToContent, (v) => (b.applyToContent = v)),
          check('b-personal', 'Personalize my workspace', () => b.personalizeWorkspace, (v) => (b.personalizeWorkspace = v), false),
          h('button', { type: 'button', class: 'btn small', id: 'brand-sheet', onclick: sheet }, icon('download', 16), 'Export brand sheet'))),
      pendingHost,
      h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Brand areas' }, TABS.map((t) => h('button', { type: 'button', role: 'tab', id: 'btab-' + t[0], 'aria-selected': String(t[0] === cur[0]), class: 'tab', onclick: () => { lastTab = t[0]; F.refresh(); } }, t[1]))),
      layout);
  };

  /* ── Help ────────────────────────────────────────────────────────── */
  const INTROS = [
    { key: 'desk', title: 'Your Desk', open: 'Open Capture an idea', to: () => { F.go('desk'); setTimeout(() => { const e = document.getElementById('idea-title'); if (e) { e.focus(); e.classList.add('is-guided'); } }, 60); },
      text: 'Your Desk shows the one piece most worth opening now. A pinned piece comes first, then anything unfinished that is due today, then the next unfinished piece on your schedule. The line above the title says why it is there. The main button names the next thing to do and opens that exact field. Capture an idea keeps a title, a note or a photo in your inbox until you are ready.' },
    { key: 'week', title: 'Your Week', open: 'Open this week', to: () => F.go('week'),
      text: 'Week shows each scheduled piece on its day, with its format and status. Drag a piece to another day, or open its menu and choose Move to date. Its words and crop stay exactly as they are. From the same menu you can duplicate a piece, reuse its photo, pin it to your Desk, or mark it published once you have posted it yourself.' },
    { key: 'brand', title: 'Your Brand', open: 'Open brand colors', to: () => F.go('brand', { tab: 'colors' }),
      text: 'Brand holds your identity, logos, colors, typography and voice. Every change shows on a real piece beside the controls. A Pantone reference and its screen color are saved separately, exactly as you enter them. When your kit changes, you choose whether it applies to future drafts only, or to the drafts you select.' }
  ];
  F.views.help = () => {
    const ws = S.mine;
    const note = h('p', { class: 'hint', role: 'status' });
    const listenBtn = (getText) => {
      const btn = h('button', { type: 'button', class: 'btn small' }, icon('sound', 16), h('span', null, 'Listen'));
      btn.addEventListener('click', async () => {
        if (btn.dataset.on) { N.stop(); return; }
        document.querySelectorAll('[data-on]').forEach((x) => { delete x.dataset.on; x.lastChild.textContent = 'Listen'; });
        btn.dataset.on = '1'; btn.lastChild.textContent = 'Stop';
        const r = await N.speak(getText());
        if (btn.dataset.on && r !== 'stopped') { delete btn.dataset.on; btn.lastChild.textContent = 'Listen'; }
        if (r === 'stopped' && N.state === 'idle') { delete btn.dataset.on; btn.lastChild.textContent = 'Listen'; }
        if (r === 'unavailable') note.textContent = 'Audio isn’t available here, so the introductions stay in writing.';
      });
      return btn;
    };
    const startSetup = (spoken) => { S.mode = 'mine'; const ob = ws.onboarding; ob.stage = 'steps'; ob.step = ob.done ? 0 : ob.step; ob.voice = spoken; ob.mode = spoken ? 'spoken' : 'read'; Save.touch(); F.go('setup', { speakNow: spoken }); };
    const usage = h('span');
    Store.estimate().then((e) => { if (e && e.quota) usage.textContent = ` About ${(e.used / 1048576).toFixed(1)} MB used of roughly ${(e.quota / 1073741824).toFixed(1)} GB this browser allows.`; });

    const backup = async () => {
      try {
        const blob = await F.buildBackup(), name = `${F.slug(CFG.kitName)}-backup_${F.today()}.json`;
        F.lastBackup = { name, blob };
        const r = await Host.saveFile(name, blob);
        toast(r === 'saved' || r === 'shared' ? `Backup saved as ${name}. It includes your images and brand kit.` : r === 'declined' ? 'Backup cancelled.' : 'This view cannot save files directly. Open Folio in a browser to back up.', { kind: r === 'unavailable' ? 'bad' : '' });
      } catch (e) { toast('The backup could not be created. Your studio is unchanged.', { kind: 'bad' }); }
    };
    const restore = () => F.filePicker('.json,application/json', (file) => F.restoreFrom(file));

    return h('div', { class: 'help' },
      h('header', null, h('p', { class: 'eyebrow' }, 'Help'), h('h1', { class: 'display small' }, 'Introductions and your files')),
      h('section', { 'aria-labelledby': 'intro-h' }, h('h2', { id: 'intro-h', class: 'side-title' }, 'Introductions'), note,
        h('ul', { class: 'intros' },
          h('li', { class: 'intro' }, h('h3', null, 'Welcome walkthrough'),
            h('ol', { class: 'intro-steps' }, F.STEPS.map((s) => h('li', null, h('strong', null, s.name + '. '), s.say))),
            h('div', { class: 'row wrap' },
              h('button', { type: 'button', class: 'btn small', id: 'help-spoken', onclick: () => startSetup(true) }, icon('sound', 16), 'Start spoken walkthrough'),
              h('a', { href: '#', class: 'link', id: 'help-setup', onclick: (e) => { e.preventDefault(); startSetup(false); } }, 'Open setup'))),
          INTROS.map((i) => h('li', { class: 'intro' }, h('h3', null, i.title), h('p', null, i.text),
            h('div', { class: 'row wrap' }, listenBtn(() => i.text), h('a', { href: '#', class: 'link', id: 'help-open-' + i.key, onclick: (e) => { e.preventDefault(); i.to(); } }, i.open)))))),
      h('section', { 'aria-labelledby': 'store-h' }, h('h2', { id: 'store-h', class: 'side-title' }, 'Where your work is stored'),
        h('p', { class: 'prose' }, Store.persistent
          ? 'Your studio lives in this browser, on this device: your name, brand kit, drafts, schedule and image files. It leaves this device only when you ask Claude for ideas, and then only the photos, links and notes on the Ideas page, your titles and your brand voice. If you clear this browser’s site data, or open Folio in another browser or on another device, you start with an empty studio. A backup file is how you protect your work or move it.'
          : 'This browser is not letting Folio store data, so your studio lasts only while this page stays open. Save a backup file before you leave, and restore it next time.', usage),
        h('div', { class: 'row wrap' },
          h('button', { type: 'button', class: 'btn', id: 'backup', onclick: backup }, icon('download', 16), 'Back up workspace'),
          h('button', { type: 'button', class: 'btn', id: 'restore', onclick: restore }, 'Restore backup'))),
      CFG.sample.enabled ? h('section', { 'aria-labelledby': 'sample-h' }, h('h2', { id: 'sample-h', class: 'side-title' }, 'Sample studio'),
        h('p', { class: 'prose' }, `See a finished week for ${CFG.sample.studioName}, a fictional lighting studio. Change its colors, edit a draft, try an export. Nothing there is saved or mixed into your studio.`),
        S.mode === 'sample' ? h('button', { type: 'button', class: 'btn', onclick: F.exitSample }, 'Exit sample')
          : h('button', { type: 'button', class: 'btn', id: 'help-sample', onclick: F.enterSample }, 'Explore the sample studio')) : null,
      h('section', { 'aria-labelledby': 'about-h' }, h('h2', { id: 'about-h', class: 'side-title' }, 'About this kit'),
        h('p', { class: 'prose hint' }, `${CFG.sample.credit} Typefaces: Instrument Serif, Instrument Sans, Bricolage Grotesque and Newsreader, used under the SIL Open Font License. Export creates a file on your device. Mark published records what you did; Folio does not post to any platform.`)));
  };

  /* Restore: validate first, show what will be replaced, then confirm. */
  F.restoreFrom = async (file) => {
    let b;
    try { b = await F.readBackup(file); } catch (e) { toast(e.message, { kind: 'bad', ms: 9000 }); return; }
    const cur = S.mine, when = b.exportedAt ? new Date(b.exportedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : 'an unknown date';
    const line = (ws, assets) => `${ws.pieces.length} ${ws.pieces.length === 1 ? 'piece' : 'pieces'}, ${ws.ideas.length} ${ws.ideas.length === 1 ? 'idea' : 'ideas'}${assets != null ? `, ${assets} image ${assets === 1 ? 'file' : 'files'}` : ''}, brand kit “${ws.brand.studioName || ws.brand.byline || 'unnamed'}”`;
    dialog({ title: 'Restore this backup?', body: h('div', { class: 'stack' },
      h('dl', { class: 'facts' }, h('dt', null, 'Backup from'), h('dd', null, when), h('dt', null, 'It contains'), h('dd', { id: 'restore-in' }, line(b.ws, b.assets.length)),
        h('dt', null, 'It replaces'), h('dd', { id: 'restore-out' }, line(cur))),
      b.skipped || b.missing ? h('p', { class: 'notice' }, `${b.skipped ? b.skipped + ' image file(s) in the backup were unreadable and will be skipped. ' : ''}${b.missing ? b.missing + ' piece(s) will show a missing-image notice.' : ''}`) : null,
      h('p', null, 'Everything in your current studio on this device is replaced. This cannot be undone, so back up first if you want to keep it.')),
      actions: [{ label: 'Cancel' }, { label: 'Replace my studio', kind: 'primary', id: 'restore-go', onClick: async () => {
        try { await F.applyBackup(b); F.applyWorkspaceTheme(); F.go('desk'); toast('Backup restored. This is your studio as it was saved.'); }
        catch (e) { toast('The restore was interrupted. Your studio is unchanged.', { kind: 'bad', ms: 9000 }); }
      } }] });
  };
})();
