/* Core: studio model, assets, saving, backup and small UI primitives. */
(function () {
  const CFG = window.FOLIO_CONFIG, Store = window.FolioStore, Render = window.FolioRender;

  /* ── Small utilities ─────────────────────────────────────────────── */
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const pad2 = (n) => String(n).padStart(2, '0');
  const isoDate = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const today = () => isoDate(new Date());
  const parseDate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = parseDate(s); d.setDate(d.getDate() + n); return isoDate(d); };
  const validDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(parseDate(s));
  const fmt = (s, o) => parseDate(s).toLocaleDateString('en-GB', o);
  const fmtLong = (s) => fmt(s, { day: 'numeric', month: 'long', year: 'numeric' });
  const fmtDay = (s) => fmt(s, { weekday: 'long', day: 'numeric', month: 'long' });
  const fmtShort = (s) => fmt(s, { weekday: 'short', day: 'numeric', month: 'short' });
  const weekStart = (s) => { const d = parseDate(s); const k = (d.getDay() + 6) % 7; d.setDate(d.getDate() - k); return isoDate(d); };
  const slug = (t) => (t || 'untitled').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'untitled';
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const k in attrs || {}) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v; // trusted, app-authored markup only (icons, config mark)
      else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'selected' || k === 'draggable' || k === 'open') el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    kids.flat(Infinity).forEach((c) => { if (c == null || c === false) return; el.append(c.nodeType ? c : document.createTextNode(String(c))); });
    return el;
  }

  const ICONS = {
    desk: '<path d="M3 8h18M5 8v11M19 8v11M9 8v5h6V8"/>',
    week: '<rect x="3.5" y="5" width="17" height="15" rx="1.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    brand: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="7.6" r="1.2"/><circle cx="7.8" cy="13" r="1.2"/><circle cx="16.2" cy="13" r="1.2"/>',
    help: '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.6a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.6M12 16.6v.2"/>',
    back: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
    more: '<circle cx="6" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="18" cy="12" r="1"/>',
    pin: '<path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7"/>',
    undo: '<path d="M8 8H4V4M4.5 8a8 8 0 1 1-1 6"/>',
    play: '<path d="M8 5.5v13l10.5-6.5z"/>',
    pause: '<path d="M8.5 5.5v13M15.5 5.5v13"/>',
    replay: '<path d="M5 12a7 7 0 1 0 2.2-5.1M7.5 3v4h4"/>',
    mute: '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4zM16 9.5l4.5 5M20.5 9.5l-4.5 5"/>',
    sound: '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
    pen: '<path d="M4.5 19.5 6 14.5 15.5 5l3.5 3.5L9.5 18zM13.5 7l3.5 3.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    photo: '<rect x="3.5" y="5" width="17" height="14" rx="1.5"/><circle cx="9" cy="10" r="1.6"/><path d="m4 17 5-4.5 3.5 3 3-2.5 4.5 4"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    arrow: '<path d="M5 12h14M13.5 6.5 19 12l-5.5 5.5"/>',
    download: '<path d="M12 4v11M7.5 11 12 15.5 16.5 11M5 19.5h14"/>',
    left: '<path d="M14.5 5.5 8 12l6.5 6.5"/>', right: '<path d="M9.5 5.5 16 12l-6.5 6.5"/>'
  };
  const icon = (name, size) => h('span', { class: 'ic', 'aria-hidden': 'true',
    html: `<svg viewBox="0 0 24 24" width="${size || 20}" height="${size || 20}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ''}</svg>` });

  /* ── State ───────────────────────────────────────────────────────── */
  const S = { mine: null, sample: null, mode: 'mine', route: '', params: {} };
  const W = () => (S.mode === 'sample' ? S.sample : S.mine);

  function starterColors() { return CFG.starterTheme.colors.map((c) => Object.assign({ id: uid() }, c)); }
  function defaultBrand() {
    return {
      studioName: '', byline: '', tagline: '', website: '', handles: '', email: '', phone: '',
      bio: '', introScript: '', businessIntro: '',
      show: { byline: true, website: false, handles: false, email: false, phone: false },
      logos: { primary: null, alternate: null, icon: null },
      logo: { pos: 'tl', scale: 1, margin: 64, variant: 'primary', plate: false },
      colors: starterColors(), pairing: CFG.starterTheme.pairing || 'editorial',
      voice: { tone: '', phrases: '', example: '' },
      applyToContent: true, personalizeWorkspace: false
    };
  }
  function newWorkspace() {
    return {
      v: 1, createdAt: Date.now(),
      profile: { preferredName: '' },
      onboarding: { stage: 'name', step: 0, mode: null, voice: false, done: false, project: null },
      brand: defaultBrand(), pieces: [], ideas: [], taste: { about: '', note: '', noteEdited: false, readSig: '', likes: [], ideas: [], kept: [], skipped: [] }, kitPending: false, lastOpened: null
    };
  }
  const str = (v, max) => (typeof v === 'string' ? v.slice(0, max || 4000) : '');
  /* Makes any loaded or imported workspace safe to use: fills defaults,
     drops unknown shapes, clamps numbers. Text is only ever rendered as text. */
  function normalize(raw) {
    const ws = newWorkspace();
    if (!raw || typeof raw !== 'object') return ws;
    ws.createdAt = Number(raw.createdAt) || Date.now();
    ws.profile.preferredName = str(raw.profile && raw.profile.preferredName, 80);
    const o = raw.onboarding || {};
    ws.onboarding = { stage: ['name', 'welcome', 'steps', 'done'].includes(o.stage) ? o.stage : 'name', step: clamp(Number(o.step) || 0, 0, 4),
      mode: ['spoken', 'read', 'explore'].includes(o.mode) ? o.mode : null, voice: !!o.voice, done: !!o.done, project: str(o.project, 40) || null, firstResultMs: Number(o.firstResultMs) || null };
    const b = raw.brand || {}, d = ws.brand;
    ['studioName', 'byline', 'tagline', 'website', 'handles', 'email', 'phone'].forEach((k) => (d[k] = str(b[k], 200)));
    ['bio', 'introScript', 'businessIntro'].forEach((k) => (d[k] = str(b[k], 4000)));
    Object.keys(d.show).forEach((k) => { if (b.show && typeof b.show[k] === 'boolean') d.show[k] = b.show[k]; });
    Object.keys(d.logos).forEach((k) => { d.logos[k] = b.logos && typeof b.logos[k] === 'string' ? b.logos[k] : null; });
    d.logo = normLogo(b.logo);
    if (Array.isArray(b.colors)) {
      d.colors = b.colors.slice(0, 24).filter((c) => c && typeof c === 'object').map((c) => ({
        id: str(c.id, 40) || uid(), name: str(c.name, 60), hex: Render.parseHex(c.hex) ? Render.toHex(Render.parseHex(c.hex)) : '',
        pantone: str(c.pantone, 60), role: ['primary', 'accent', 'background', 'text'].includes(c.role) ? c.role : ''
      }));
    }
    d.pairing = Render.PAIRINGS[b.pairing] ? b.pairing : d.pairing;
    if (b.voice) ['tone', 'phrases', 'example'].forEach((k) => (d.voice[k] = str(b.voice[k], 2000)));
    d.applyToContent = b.applyToContent !== false; d.personalizeWorkspace = !!b.personalizeWorkspace;
    ws.pieces = (Array.isArray(raw.pieces) ? raw.pieces : []).slice(0, 2000).filter((p) => p && Render.FORMATS[p.format]).map((p) => ({
      id: str(p.id, 40) || uid(), setId: str(p.setId, 40) || uid(), format: p.format, sample: false,
      title: str(p.title, 300), kicker: str(p.kicker, 60), caption: str(p.caption, 5000), quote: str(p.quote, 600), attribution: str(p.attribution, 120),
      photo: typeof p.photo === 'string' ? p.photo : null,
      crop: { x: clamp(Number(p.crop && p.crop.x) || 0.5, 0, 1), y: clamp(Number(p.crop && p.crop.y) || 0.5, 0, 1), zoom: clamp(Number(p.crop && p.crop.zoom) || 1, 1, 3) },
      layout: Render.LAYOUTS[p.format][p.layout] ? p.layout : 'classic', sub: str(p.sub, 200),
      slides: (p.format === 'cover' && Array.isArray(p.slides) ? p.slides : []).slice(0, 9).filter((s) => s && typeof s === 'object').map(newSlide),
      items: (p.format === 'cover' && Array.isArray(p.items) ? p.items : []).filter((x) => typeof x === 'string').slice(0, 8),
      textPos: ['bottom', 'top', 'middle', 'overlay'].includes(p.textPos) ? p.textPos : 'bottom',
      size: ['s', 'm', 'l'].includes(p.size) ? p.size : 'm', style: ['paper', 'ink', 'accent'].includes(p.style) ? p.style : 'paper',
      showDate: !!p.showDate, date: validDate(p.date) ? p.date : null, pinned: !!p.pinned,
      exportedAt: Number(p.exportedAt) || null, publishedAt: Number(p.publishedAt) || null,
      look: normLook(p.look, d), createdAt: Number(p.createdAt) || Date.now(), updatedAt: Number(p.updatedAt) || Date.now()
    }));
    ws.ideas = (Array.isArray(raw.ideas) ? raw.ideas : []).slice(0, 2000).filter((i) => i && typeof i === 'object').map((i) => ({
      id: str(i.id, 40) || uid(), title: str(i.title, 300), note: str(i.note, 2000), photo: typeof i.photo === 'string' ? i.photo : null, createdAt: Number(i.createdAt) || Date.now()
    }));
    const q = raw.taste || {}, arr = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []);
    ws.taste = { about: str(q.about, 600), note: str(q.note, 1200), noteEdited: !!q.noteEdited, readSig: str(q.readSig, 40000),
      likes: arr(q.likes, 24).filter((l) => l && ((l.kind === 'photo' && typeof l.photo === 'string') || (l.kind === 'link' && /^https?:\/\/[^\s]+$/i.test(l.url)))).map((l) => ({
        id: str(l.id, 40) || uid(), kind: l.kind, photo: l.kind === 'photo' ? l.photo : null, url: l.kind === 'link' ? str(l.url, 500) : '', why: str(l.why, 300), seen: str(l.seen, 500), looked: !!l.looked })).filter((l) => { try { return l.kind === 'photo' || !!new URL(l.url); } catch (e) { return false; } }),
      ideas: arr(q.ideas, 5).filter((i) => i && str(i.title)).map((i) => ({ id: str(i.id, 40) || uid(), title: str(i.title, 160), angle: str(i.angle, 400), photo: str(i.photo, 200), style: SET_STYLES[i.style] ? i.style : 'classic', saved: !!i.saved })),
      kept: arr(q.kept, 60).filter((x) => typeof x === 'string').map((x) => x.slice(0, 160)), skipped: arr(q.skipped, 60).filter((x) => typeof x === 'string').map((x) => x.slice(0, 160)) };
    ws.kitPending = !!raw.kitPending;
    ws.lastOpened = typeof raw.lastOpened === 'string' ? raw.lastOpened : null;
    return ws;
  }
  function newSlide(s) {
    s = s || {}; const c = s.crop || {};
    return { title: str(s.title, 160), body: str(s.body, 700), photo: typeof s.photo === 'string' ? s.photo : null,
      crop: { x: clamp(Number(c.x) || 0.5, 0, 1), y: clamp(Number(c.y) || 0.5, 0, 1), zoom: clamp(Number(c.zoom) || 1, 1, 3) } };
  }
  function normLogo(l) {
    l = l || {};
    return { pos: ['tl', 'tr', 'bl', 'br'].includes(l.pos) ? l.pos : 'tl', scale: clamp(Number(l.scale) || 1, 0.5, 2), margin: clamp(l.margin == null ? 64 : Number(l.margin) || 64, 24, 160),
      variant: ['primary', 'alternate', 'icon'].includes(l.variant) ? l.variant : 'primary', plate: !!l.plate };
  }
  function normLook(l, brand) {
    const base = snapLook(brand);
    if (!l || typeof l !== 'object') return base;
    ['byline', 'website', 'handles', 'email', 'phone'].forEach((k) => { if (typeof l[k] === 'string') base[k] = l[k].slice(0, 200); });
    if (l.show) Object.keys(base.show).forEach((k) => { if (typeof l.show[k] === 'boolean') base.show[k] = l.show[k]; });
    if (l.colors) ['accent', 'background', 'text'].forEach((k) => { const c = Render.parseHex(l.colors[k]); if (c) base.colors[k] = Render.toHex(c); });
    if (Render.PAIRINGS[l.pairing]) base.pairing = l.pairing;
    if (l.logos) Object.keys(base.logos).forEach((k) => { base.logos[k] = typeof l.logos[k] === 'string' ? l.logos[k] : null; });
    base.logo = normLogo(l.logo);
    return base;
  }

  /* ── Brand → the look a piece is drawn with ──────────────────────── */
  function roleHex(colors, role) { const c = (colors || []).find((x) => x.role === role && Render.parseHex(x.hex)); return c ? c.hex : null; }
  function starterHex(role) { return roleHex(CFG.starterTheme.colors, role); }
  function brandColors(brand) {
    const use = brand.applyToContent !== false ? brand.colors : [];
    const primary = roleHex(use, 'primary') || starterHex('primary') || '#2145D8';
    return {
      accent: roleHex(use, 'accent') || primary,
      background: roleHex(use, 'background') || starterHex('background') || '#F7F4EE',
      text: roleHex(use, 'text') || starterHex('text') || '#191816'
    };
  }
  function snapLook(brand) {
    const on = brand.applyToContent !== false;
    return {
      byline: brand.byline || brand.studioName || '', website: brand.website, handles: brand.handles, email: brand.email, phone: brand.phone,
      show: Object.assign({}, brand.show), colors: brandColors(brand),
      pairing: on ? brand.pairing : CFG.starterTheme.pairing,
      logos: on ? Object.assign({}, brand.logos) : { primary: null, alternate: null, icon: null },
      logo: Object.assign({}, brand.logo)
    };
  }
  const lookKey = (l) => JSON.stringify([l.byline, l.website, l.handles, l.email, l.phone, l.show, l.colors, l.pairing, l.logos, l.logo]);

  /* ── Pieces ──────────────────────────────────────────────────────── */
  function newPiece(format, o) {
    const w = W();
    return Object.assign({
      id: uid(), setId: uid(), format, sample: S.mode === 'sample', title: '', kicker: '', caption: '', quote: '', attribution: '',
      photo: null, crop: { x: 0.5, y: 0.5, zoom: 1 }, textPos: 'bottom', size: 'm', style: 'paper', layout: 'classic', sub: '', slides: [], items: [], showDate: false,
      date: null, pinned: false, exportedAt: null, publishedAt: null, look: snapLook(w.brand), createdAt: Date.now(), updatedAt: Date.now()
    }, o || {});
  }
  /* Changes how a piece is drawn and starts it from that style's defaults. Words, photos and slides stay. */
  function setLayout(p, k) {
    const was = p.layout;
    p.layout = k;
    p.textPos = k === 'guide' ? 'middle' : k === 'editorial' ? 'top' : 'bottom';
    if (p.format !== 'quote') p.style = k === 'guide' ? 'accent' : 'paper';
    if (k === 'guide' && !p.slides.length) p.slides = [newSlide(), newSlide(), newSlide()];
    if (k === 'board' && !p.items.length && p.photo) p.items = [p.photo];
    if (k === 'post' && was !== 'post') { // the round picture is the author, not the post's subject
      const last = W().pieces.filter((x) => x !== p && x.layout === 'post' && x.photo).pop();
      p.photo = last ? last.photo : null; p.crop = last ? clone(last.crop) : { x: 0.5, y: 0.5, zoom: 1 };
    }
  }
  /* A starting style for a whole set: which layout each format opens in. */
  const SET_STYLES = {
    classic: { label: 'Classic', note: 'Photo, label and headline', use: {} },
    editorial: { label: 'Editorial', note: 'One large line, quiet labels', use: { cover: 'editorial', story: 'editorial' } },
    guide: { label: 'Step by step', note: 'A numbered carousel with slides', use: { cover: 'guide', story: 'editorial' } },
    board: { label: 'Product board', note: 'Up to eight items around a title', use: { cover: 'board', story: 'editorial' } },
    post: { label: 'Post card', note: 'A short thought, signed by you', use: { quote: 'post' }, first: 'quote' }
  };
  const PROJECTS = {
    week: { label: 'A week of content', kicker: 'This week', spread: [1, 2, 4] },
    launch: { label: 'A product launch', kicker: 'New', spread: [1, 2, 3] },
    service: { label: 'A service promotion', kicker: 'Now booking', spread: [1, 3, 5] },
    scratch: { label: 'Start from scratch', kicker: '', spread: null }
  };
  /* "Preview my week": one photo + one title → three separately composed pieces. */
  function createSet(o) {
    const w = W(), setId = uid(), proj = PROJECTS[o.project] || PROJECTS.scratch;
    const start = o.startDate || null, spread = o.spread || proj.spread;
    const date = (i) => (start ? addDays(start, [0, 1, 3][i]) : spread && o.schedule !== false ? addDays(today(), spread[i]) : null);
    const kicker = o.kicker != null ? o.kicker : proj.kicker;
    const base = { setId, title: o.title || '', kicker, photo: o.photo || null, caption: o.caption || '' };
    const set = [
      newPiece('cover', Object.assign({}, base, { date: date(0), crop: { x: 0.5, y: 0.45, zoom: 1 } })),
      newPiece('story', Object.assign({}, base, { date: date(1), crop: { x: 0.5, y: 0.4, zoom: 1.12 } })),
      newPiece('quote', Object.assign({}, base, { date: date(2), quote: o.quote || (o.style === 'post' ? o.title || '' : '') }))
    ];
    // A light logo would vanish on a pale card: use the dark alternate there, or start that card on the dark style.
    const q = set[2], L = q.look.logos, lum = Assets.lums.get(L.primary), alt = Assets.lums.get(L.alternate);
    if (typeof lum === 'number' && lum > 0.6 && Render.luminance(q.look.colors.background) > 0.6) {
      if (!L.alternate) q.style = 'ink';
      else if (q.look.logo.variant === 'primary' && typeof alt === 'number' && alt < 0.4) q.look.logo.variant = 'alternate';
    }
    const use = (SET_STYLES[o.style] || SET_STYLES.classic).use;
    set.forEach((p) => { if (use[p.format]) setLayout(p, use[p.format]); });
    w.pieces.push(...set);
    return set;
  }
  function todo(p) {
    const t = [];
    if (p.layout === 'board') { if (!p.items.length) t.push({ key: 'items', label: 'Add items', short: 'items still needed' }); }
    else if (p.format !== 'quote' && !p.photo) t.push({ key: 'photo', label: p.format === 'cover' ? 'Choose cover' : 'Choose photo', short: p.format === 'cover' ? 'cover photo still needed' : 'photo still needed' });
    if (p.format !== 'quote' && !p.title.trim()) t.push({ key: 'title', label: 'Add title', short: 'title still needed' });
    if (p.format === 'quote' && !p.quote.trim()) t.push({ key: 'quote', label: 'Add quote', short: 'quote still needed' });
    if (p.slides && p.slides.some((s) => !s.title.trim() && !s.body.trim() && !s.photo)) t.push({ key: 'slides', label: 'Finish slides', short: 'slides still needed' });
    if (!p.caption.trim()) t.push({ key: 'caption', label: 'Finish caption', short: 'caption still needed' });
    return t;
  }
  function status(p) {
    if (p.publishedAt) return { key: 'published', label: 'Marked published' };
    if (p.exportedAt) return { key: 'exported', label: 'Exported' };
    if (!todo(p).length) return { key: 'ready', label: 'Ready' };
    return { key: 'planned', label: 'Planned' };
  }
  const unfinished = (p) => !p.exportedAt && !p.publishedAt;
  const pieceName = (p) => (p.format === 'quote' ? (p.quote.trim() || p.title.trim()) : p.title.trim()) || 'Untitled ' + Render.FORMATS[p.format].noun;
  /* Desk priority: pinned → unfinished due today → next scheduled unfinished → the rest. */
  function featured(w) {
    const ps = w.pieces, t = today();
    const byDate = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.createdAt - b.createdAt);
    return ps.find((p) => p.pinned)
      || ps.filter((p) => unfinished(p) && p.date === t).sort(byDate)[0]
      || ps.filter((p) => unfinished(p) && p.date && p.date > t).sort(byDate)[0]
      || ps.filter((p) => unfinished(p) && p.date && p.date < t).sort(byDate).pop()
      || ps.filter((p) => unfinished(p)).sort((a, b) => b.updatedAt - a.updatedAt)[0]
      || ps.slice().sort((a, b) => b.updatedAt - a.updatedAt)[0] || null;
  }
  function whenWord(date) {
    if (!date) return null;
    const t = today();
    if (date === t) return 'Today';
    if (date === addDays(t, 1)) return 'Tomorrow';
    if (date === addDays(t, -1)) return 'Yesterday';
    if (date > t && date <= addDays(t, 6)) return fmt(date, { weekday: 'long' });
    return fmt(date, { day: 'numeric', month: 'short' });
  }
  function reason(p) {
    const noun = Render.FORMATS[p.format].noun, when = whenWord(p.date), t = todo(p), st = status(p);
    const head = when ? (/^\d/.test(when) ? `${noun[0].toUpperCase() + noun.slice(1)} for ${when}` : `${when}’s ${noun}`) : `Unscheduled ${noun}`;
    const tail = st.key === 'published' ? 'marked published' : st.key === 'exported' ? 'exported, not yet marked published' : t.length ? t[0].short : 'ready to export';
    return (p.pinned ? 'Pinned · ' : '') + head + ' · ' + tail;
  }
  function primaryAction(p) {
    const t = todo(p);
    if (t.length) return { label: t[0].label, focus: t[0].key };
    if (!p.exportedAt) return { label: 'Review export', focus: 'export' };
    if (!p.publishedAt) return { label: 'Mark published', focus: 'publish' };
    return { label: 'Open piece', focus: null };
  }

  /* ── Assets (photos and logos) ───────────────────────────────────── */
  const loadImg = (url) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('decode')); i.src = url; });
  function logoLum(img) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0, 64, 64);
    const d = x.getImageData(0, 0, 64, 64).data; let s = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 40) { s += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255; n++; }
    return n ? s / n : 0.5;
  }
  function sanitizeSvg(text) {
    const bad = new Error('That SVG could not be read. Export it again from your design tool, or use a transparent PNG.');
    const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
    const root = doc.documentElement;
    if (!root || root.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) throw bad;
    doc.querySelectorAll('script,foreignObject,iframe,object,embed,audio,video,animate,set,animateTransform,animateMotion,a,link,meta').forEach((n) => n.remove());
    doc.querySelectorAll('style').forEach((n) => { if (/@import|url\s*\(|expression|javascript/i.test(n.textContent)) n.remove(); });
    doc.querySelectorAll('*').forEach((el) => {
      [...el.attributes].forEach((a) => {
        const n = a.name.toLowerCase(), v = a.value.trim();
        if (n.startsWith('on')) el.removeAttribute(a.name);
        else if (n === 'href' || n === 'xlink:href' || n === 'src') { if (!(v.startsWith('#') || /^data:image\/(png|jpeg|webp|gif);/i.test(v))) el.removeAttribute(a.name); }
        else if (/javascript:|url\s*\(\s*['"]?\s*(?!#)/i.test(v)) el.removeAttribute(a.name);
      });
    });
    const vb = (root.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
    let w = parseFloat(root.getAttribute('width')), hh = parseFloat(root.getAttribute('height'));
    if (!(w > 0 && hh > 0) || /%/.test(root.getAttribute('width') || '')) { if (vb.length === 4 && vb[2] > 0 && vb[3] > 0) { w = vb[2]; hh = vb[3]; } else { w = 1000; hh = 1000; } }
    const k = 1600 / Math.max(w, hh);
    root.setAttribute('width', Math.round(w * k)); root.setAttribute('height', Math.round(hh * k));
    if (vb.length !== 4) root.setAttribute('viewBox', `0 0 ${w} ${hh}`);
    return new XMLSerializer().serializeToString(doc);
  }
  const canvasBlob = (c, type, q) => new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Could not create the image.'))), type || 'image/png', q));

  const Assets = {
    cache: new Map(), sample: new Map(), lums: new Map(),
    get(id) {
      if (!id) return Promise.resolve(null);
      if (!this.cache.has(id)) {
        this.cache.set(id, (async () => {
          const rec = id.startsWith('s:') ? this.sample.get(id) : await Store.getAsset(id);
          if (!rec) return null;
          if (typeof rec.lum === 'number') this.lums.set(id, rec.lum);
          const url = rec.url || URL.createObjectURL(rec.blob);
          return { img: await loadImg(url), rec, url };
        })().catch(() => null));
      }
      return this.cache.get(id);
    },
    /** Validates and stores an uploaded photo or logo. Throws a plain-language Error. */
    async add(file, kind) {
      if (!file) throw new Error('No file was chosen.');
      const type = (file.type || '').toLowerCase(), name = file.name || 'upload';
      const isSvg = type === 'image/svg+xml' || /\.svg$/i.test(name);
      const okPhoto = ['image/jpeg', 'image/png', 'image/webp'], okLogo = ['image/png', 'image/webp', 'image/jpeg'];
      if (kind === 'photo' && !okPhoto.includes(type)) throw new Error('Photos need to be JPEG, PNG or WebP. That file is a different type.');
      if (kind === 'logo' && !isSvg && !okLogo.includes(type)) throw new Error('Logos need to be a transparent PNG or an SVG. That file is a different type.');
      if (file.size > 40 * 1024 * 1024) throw new Error('That file is larger than 40 MB. Export a smaller version and try again.');
      if (file.size === 0) throw new Error('That file is empty.');
      let blob = file, outType = type;
      if (isSvg) {
        if (file.size > 2 * 1024 * 1024) throw new Error('That SVG is larger than 2 MB. Simplify it or use a PNG.');
        const clean = sanitizeSvg(await file.text());
        const url = URL.createObjectURL(new Blob([clean], { type: 'image/svg+xml' }));
        let img;
        try { img = await loadImg(url); } catch (e) { throw new Error('That SVG could not be drawn. Use a transparent PNG instead.'); } finally { setTimeout(() => URL.revokeObjectURL(url), 2000); }
        const c = document.createElement('canvas'); c.width = img.naturalWidth || 1600; c.height = img.naturalHeight || 1600;
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        blob = await canvasBlob(c, 'image/png'); outType = 'image/png';
      }
      const url = URL.createObjectURL(blob);
      let img;
      try { img = await loadImg(url); } catch (e) { URL.revokeObjectURL(url); throw new Error('That file could not be opened as an image. It may be damaged.'); }
      const rec = { id: (S.mode === 'sample' ? 's:u' : 'a') + uid(), blob, type: outType, name: name.slice(0, 120), w: img.naturalWidth, h: img.naturalHeight, kind, lum: kind === 'logo' ? logoLum(img) : null, addedAt: Date.now() };
      if (S.mode === 'sample') this.sample.set(rec.id, rec);
      else {
        try { await Store.putAsset(rec); }
        catch (e) { URL.revokeObjectURL(url); throw new Error(storageMessage(e, 'That image could not be saved')); }
      }
      this.cache.set(rec.id, Promise.resolve({ img, rec, url }));
      if (typeof rec.lum === 'number') this.lums.set(rec.id, rec.lum);
      return rec;
    }
  };
  function storageMessage(e, lead) {
    const full = e && (e.name === 'QuotaExceededError' || /quota/i.test(e.message || ''));
    return full ? `${lead}: this device has run out of storage space for Folio. Back up your studio, then remove photos you no longer need.`
      : `${lead}. Your last saved work is still safe.`;
  }

  /* ── Painting ────────────────────────────────────────────────────── */
  async function paint(canvas, piece, o) {
    o = o || {};
    const seq = (canvas._seq = (canvas._seq || 0) + 1);
    await Render.loadFonts();
    const p = o.look ? Object.assign({}, piece, { look: o.look }) : piece;
    const look = p.look;
    const lid = look.logos[look.logo.variant] || look.logos.primary;
    const n = p.slides && o.slide ? Math.min(o.slide, p.slides.length) : 0, pid = n ? p.slides[n - 1].photo : p.photo;
    const items = p.layout === 'board' && !n ? await Promise.all(p.items.map((id) => Assets.get(id))) : [];
    const [photo, logo] = await Promise.all([Assets.get(pid), Assets.get(lid)]);
    if (canvas._seq !== seq) return null; // a newer paint superseded this one
    const info = Render.draw(canvas, p, { photo: photo && photo.img, logo: logo && logo.img, logoLum: logo && logo.rec.lum,
      slide: n, items: items.filter(Boolean).map((a) => a.img), scale: o.scale || 1, guides: !!o.guides, dateLabel: p.showDate && p.date ? fmtLong(p.date) : '' });
    info.missingPhoto = p.layout === 'board' && !n ? items.some((a) => !a) : !!pid && !photo;
    return info;
  }
  /* New drafts only: where the primary logo is hard to see and the alternate is clear, start with the alternate. */
  async function fitLogos(set) {
    await Promise.all(set.map(async (p) => {
      const l = p.look;
      if (l.logo.variant !== 'primary' || !l.logos.primary || !l.logos.alternate) return;
      const low = async (look) => { const r = await paint(document.createElement('canvas'), p, { scale: 0.25, look }); return !r || r.logoLow; };
      const alt = Object.assign({}, l, { logo: Object.assign({}, l.logo, { variant: 'alternate' }) });
      if (await low(l) && !(await low(alt))) l.logo.variant = 'alternate';
    })).catch(() => {});
  }
  function thumb(piece, cssW, o) {
    const F = Render.FORMATS[piece.format];
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const c = h('canvas', { class: 'thumb', role: 'img', 'aria-label': `${F.label}: ${pieceName(piece)}`, style: `aspect-ratio:${F.w}/${F.h}` });
    c.width = Math.round(cssW * dpr); c.height = Math.round(cssW * dpr * F.h / F.w);
    paint(c, piece, Object.assign({ scale: (cssW * dpr) / F.w }, o || {}));
    return c;
  }

  /* ── Saving ──────────────────────────────────────────────────────── */
  const Save = {
    status: 'saved', timer: null, error: null, listeners: new Set(),
    on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
    set(s) { this.status = s; this.listeners.forEach((f) => f(s)); },
    touch() {
      if (S.mode === 'sample') return;
      this.set('saving'); clearTimeout(this.timer);
      this.timer = setTimeout(() => this.flush(), 400);
    },
    async flush() {
      clearTimeout(this.timer);
      if (!S.mine) return true;
      try { await Store.setKV('workspace', S.mine); this.error = null; this.set(Store.persistent ? 'saved' : 'memory'); return true; }
      catch (e) { this.error = e; this.set('failed'); return false; }
    }
  };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && Save.status === 'saving') Save.flush(); });

  /* ── Backup and restore ──────────────────────────────────────────── */
  const blobToDataUrl = (b) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(b); });
  async function buildBackup() {
    await Save.flush();
    const assets = await Store.allAssets();
    const out = [];
    for (const a of assets) out.push({ id: a.id, name: a.name, type: a.type, kind: a.kind, w: a.w, h: a.h, lum: a.lum, data: await blobToDataUrl(a.blob) });
    const doc = { format: 'folio-backup', version: 1, kit: CFG.kitName, exportedAt: new Date().toISOString(), workspace: S.mine, assets: out };
    return new Blob([JSON.stringify(doc)], { type: 'application/json' });
  }
  /* Reads and fully validates a backup WITHOUT changing anything. */
  async function readBackup(file) {
    const fail = (m) => { throw new Error(m + ' Nothing in your studio was changed.'); };
    if (!file) fail('No file was chosen.');
    if (file.size > 600 * 1024 * 1024) fail('That file is too large to be a Folio backup.');
    let doc;
    try { doc = JSON.parse(await file.text()); } catch (e) { fail('That file is not a Folio backup, or it is damaged.'); }
    if (!doc || doc.format !== 'folio-backup' || typeof doc.workspace !== 'object' || !doc.workspace) fail('That file is not a Folio backup.');
    if (doc.version !== 1) fail('That backup was made by a newer version of this kit and cannot be read here.');
    if (!Array.isArray(doc.workspace.pieces) || typeof doc.workspace.brand !== 'object') fail('That backup is incomplete.');
    const ws = normalize(doc.workspace);
    const assets = [];
    let skipped = 0;
    for (const a of Array.isArray(doc.assets) ? doc.assets.slice(0, 5000) : []) {
      try {
        if (!a || typeof a.id !== 'string' || typeof a.data !== 'string' || !/^data:image\/(png|jpeg|webp);base64,/.test(a.data)) throw 0;
        const blob = await (await fetch(a.data)).blob();
        const url = URL.createObjectURL(blob);
        const img = await loadImg(url).finally(() => URL.revokeObjectURL(url));
        assets.push({ id: a.id, blob, type: blob.type, name: str(a.name, 120), kind: a.kind === 'logo' ? 'logo' : 'photo', w: img.naturalWidth, h: img.naturalHeight, lum: typeof a.lum === 'number' ? a.lum : null, addedAt: Date.now() });
      } catch (e) { skipped++; }
    }
    const have = new Set(assets.map((a) => a.id));
    let missing = 0;
    ws.pieces.forEach((p) => [p.photo].concat(p.slides.map((s) => s.photo), p.items).forEach((id) => { if (id && !have.has(id)) missing++; }));
    return { ws, assets, skipped, missing, exportedAt: typeof doc.exportedAt === 'string' ? doc.exportedAt : null };
  }
  async function applyBackup(b) {
    await Store.replaceAll(b.ws, b.assets); // one transaction: all or nothing
    Assets.cache.forEach((p, id) => { if (!id.startsWith('s:')) Assets.cache.delete(id); });
    S.mine = b.ws; S.mode = 'mine';
    Save.set(Store.persistent ? 'saved' : 'memory');
  }

  /* ── UI primitives ───────────────────────────────────────────────── */
  function toast(msg, o) {
    const region = document.getElementById('toasts');
    const t = h('div', { class: 'toast' + (o && o.kind ? ' is-' + o.kind : ''), role: 'status' }, h('span', null, msg));
    if (o && o.action) t.append(h('button', { class: 'link', type: 'button', onclick: () => { o.action.fn(); t.remove(); } }, o.action.label));
    region.append(t);
    setTimeout(() => t.remove(), (o && o.ms) || 5200);
    return t;
  }
  function dialog(o) {
    const d = h('dialog', { class: 'dlg' + (o.wide ? ' is-wide' : ''), 'aria-labelledby': 'dlg-title' });
    const close = (v) => { try { d.close(); } catch (e) {} d.remove(); if (o.onClose) o.onClose(v); };
    const actions = h('div', { class: 'dlg-actions' });
    (o.actions || []).forEach((a) => actions.append(h('button', { type: 'button', class: 'btn ' + (a.kind || 'quiet'), id: a.id, disabled: a.disabled,
      onclick: async (e) => { const r = a.onClick ? await a.onClick(e, close) : undefined; if (r !== false && !a.stay) close(a.value); } }, a.label)));
    d.append(h('div', { class: 'dlg-head' }, h('h2', { id: 'dlg-title' }, o.title),
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Close', onclick: () => close() }, icon('close'))),
      h('div', { class: 'dlg-body' }, o.body), actions);
    d.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    document.body.append(d);
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    d.close_ = close;
    return d;
  }
  function menu(anchor, items) {
    document.querySelectorAll('.menu').forEach((m) => m.remove());
    const m = h('div', { class: 'menu', role: 'menu' });
    const close = () => { m.remove(); document.removeEventListener('pointerdown', out, true); document.removeEventListener('keydown', key, true); anchor.setAttribute('aria-expanded', 'false'); };
    const out = (e) => { if (!m.contains(e.target) && e.target !== anchor && !anchor.contains(e.target)) close(); };
    const key = (e) => {
      const btns = [...m.querySelectorAll('button')], i = btns.indexOf(document.activeElement);
      if (e.key === 'Escape') { close(); anchor.focus(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); (btns[i + 1] || btns[0]).focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); (btns[i - 1] || btns[btns.length - 1]).focus(); }
    };
    items.filter(Boolean).forEach((it) => m.append(h('button', { type: 'button', role: 'menuitem', class: it.danger ? 'is-danger' : '', onclick: () => { close(); it.fn(); } }, it.label)));
    document.body.append(m);
    const r = anchor.getBoundingClientRect(), mw = m.offsetWidth, mh = m.offsetHeight;
    m.style.left = clamp(r.right - mw, 8, window.innerWidth - mw - 8) + window.scrollX + 'px';
    m.style.top = (r.bottom + mh + 8 > window.innerHeight ? Math.max(8, r.top - mh - 6) : r.bottom + 6) + window.scrollY + 'px';
    anchor.setAttribute('aria-expanded', 'true');
    setTimeout(() => { document.addEventListener('pointerdown', out, true); document.addEventListener('keydown', key, true); const b = m.querySelector('button'); if (b) b.focus(); }, 0);
  }
  /* A labelled file chooser that reports problems in plain language. */
  function filePicker(accept, cb) {
    const i = h('input', { type: 'file', accept, class: 'sr-only', tabindex: '-1', 'aria-hidden': 'true' });
    i.addEventListener('change', () => { const f = i.files && i.files[0]; i.remove(); if (f) cb(f); });
    document.body.append(i); i.click();
  }

  window.Folio = { CFG, S, W, h, icon, uid, today, isoDate, parseDate, addDays, validDate, fmt, fmtLong, fmtDay, fmtShort, weekStart, slug, clone, clamp,
    newWorkspace, normalize, defaultBrand, snapLook, brandColors, lookKey, roleHex, newPiece, newSlide, setLayout, createSet, PROJECTS, SET_STYLES, todo, status, unfinished, pieceName, featured, reason, whenWord, primaryAction,
    Assets, loadImg, canvasBlob, storageMessage, paint, fitLogos, thumb, Save, buildBackup, readBackup, applyBackup, toast, dialog, menu, filePicker };
})();
