/* App shell, onboarding, Desk and Week. */
(function () {
  const F = window.Folio, Host = window.FolioHost, R = window.FolioRender, Store = window.FolioStore;
  const { CFG, S, W, h, icon, today, addDays, Save, toast, dialog, menu } = F;
  const N = Host.Narrator;
  const views = (F.views = {});
  let leave = [];
  F.onLeave = (fn) => leave.push(fn);

  /* ── Shell ───────────────────────────────────────────────────────── */
  const MAIN = ['desk', 'week', 'brand'];
  function saveChip() {
    const el = h('button', { type: 'button', class: 'save-chip', id: 'save-status', 'aria-live': 'polite' });
    const paintChip = () => {
      const s = S.mode === 'sample' ? 'sample' : Save.status;
      el.dataset.state = s;
      el.disabled = s !== 'failed';
      el.textContent = { sample: 'Sample · not saved', saving: 'Saving…', saved: 'Saved', memory: 'Not being saved', failed: 'Not saved · Retry' }[s];
      el.title = s === 'memory' ? 'This browser is not letting Folio store data. Use Help → Back up workspace to keep your work.' : s === 'failed' ? 'The last change could not be saved. Choose to try again.' : '';
    };
    el.addEventListener('click', async () => { if (Save.status === 'failed') { Save.set('saving'); if (!(await Save.flush())) toast(F.storageMessage(Save.error, 'Still not saved'), { kind: 'bad' }); } });
    const off = Save.on(paintChip); F.onLeave(off); paintChip();
    return el;
  }
  function shell(route) {
    const mast = document.getElementById('mast'), tabs = document.getElementById('tabbar'), banner = document.getElementById('banner');
    const setup = ['name', 'welcome', 'setup'].includes(route);
    document.body.dataset.route = route;
    document.body.dataset.mode = S.mode;
    const link = (r, label) => h('a', { href: '#' + r, class: 'nav-link', 'aria-current': S.route === r || (r === 'desk' && S.route === 'ideas') ? 'page' : null, onclick: (e) => { e.preventDefault(); go(r); } }, label);
    mast.replaceChildren(
      h('a', { href: '#desk', class: 'mark', 'aria-label': CFG.kitName + ', go to Desk', onclick: (e) => { e.preventDefault(); if (!setup) go('desk'); } },
        h('span', { class: 'mark-glyph', html: CFG.markSvg }), h('span', { class: 'mark-name' }, CFG.kitName)),
      setup ? h('span', { class: 'mast-spacer' }) : h('nav', { class: 'mast-nav', 'aria-label': 'Main' }, link('desk', 'Desk'), link('week', 'Week'), link('brand', 'Brand')),
      h('div', { class: 'mast-end' },
        setup ? (route === 'setup' ? h('button', { type: 'button', class: 'btn quiet small', onclick: () => go('desk') }, 'Finish later') : null) : saveChip(),
        setup ? null : h('a', { href: '#help', class: 'nav-link help-link', 'aria-current': S.route === 'help' ? 'page' : null, onclick: (e) => { e.preventDefault(); go('help'); } }, icon('help', 18), h('span', null, 'Help')))
    );
    tabs.hidden = setup || route === 'edit';
    tabs.replaceChildren(...MAIN.map((r) => h('a', { href: '#' + r, 'aria-current': S.route === r || (r === 'desk' && S.route === 'ideas') ? 'page' : null, onclick: (e) => { e.preventDefault(); go(r); } }, icon(r, 22), h('span', null, r[0].toUpperCase() + r.slice(1)))));
    banner.replaceChildren();
    if (S.mode === 'sample') {
      banner.append(h('div', { class: 'sample-bar', role: 'status' },
        h('p', null, h('strong', null, 'Sample studio'), ` · ${CFG.sample.studioName} is a fictional brand. Try anything; none of it is saved or added to your studio.`),
        h('button', { type: 'button', class: 'btn small on-dark', onclick: exitSample }, 'Exit sample')));
    } else if (!setup && Save.status === 'memory') {
      banner.append(h('div', { class: 'notice-bar', role: 'status' }, h('p', null, 'This browser is not letting Folio store data, so your work lasts only while this page stays open. Back up your workspace from Help before you leave.')));
    }
  }
  function go(route, params, o) {
    N.stop();
    document.querySelectorAll('.menu').forEach((m) => m.remove());
    leave.forEach((fn) => { try { fn(); } catch (e) {} }); leave = [];
    const keep = o && o.keepScroll ? window.scrollY : 0;
    S.route = route; S.params = params || {};
    shell(route);
    const main = document.getElementById('main');
    main.replaceChildren(views[route](S.params));
    if (['desk', 'week', 'brand', 'help'].includes(route)) { try { if (location.hash !== '#' + route) history.replaceState(null, '', '#' + route); } catch (e) {} }
    window.scrollTo(0, keep);
    if (!(o && o.keepScroll)) { const t = main.querySelector('h1'); if (t) { t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); } }
  }
  const refresh = () => go(S.route, S.params, { keepScroll: true });
  F.go = go; F.refresh = refresh;
  window.addEventListener('hashchange', () => {
    const r = location.hash.slice(1);
    if (['desk', 'week', 'brand', 'help'].includes(r) && r !== S.route && S.mine && S.mine.onboarding.stage !== 'name' && S.mine.onboarding.stage !== 'welcome') go(r);
  });

  async function enterSample() {
    if (!CFG.sample.enabled) return;
    S.sample = await F.Sample.build(); S.mode = 'sample';
    applyWorkspaceTheme(); go('desk');
  }
  function exitSample() { S.mode = 'mine'; S.sample = null; applyWorkspaceTheme(); go('desk'); toast('You are back in your own studio.'); }
  F.enterSample = enterSample; F.exitSample = exitSample;

  /* "Personalize my workspace": the buyer's colour on the interface, kept legible. */
  function applyWorkspaceTheme() {
    const root = document.documentElement.style, b = W() && W().brand;
    const hex = b && b.personalizeWorkspace ? F.roleHex(b.colors, 'primary') : null;
    if (!hex) { ['--action', '--on-action', '--action-ink', '--action-edge'].forEach((k) => root.removeProperty(k)); return; }
    const paper = '#F7F4EE';
    root.setProperty('--action', hex);
    root.setProperty('--on-action', R.onColor(hex));
    root.setProperty('--action-ink', R.contrast(hex, paper) >= 4.5 ? hex : '#191816'); // text and links stay readable
    root.setProperty('--action-edge', R.contrast(hex, paper) >= 3 ? hex : '#191816');   // pale fills get an ink edge
  }
  F.applyWorkspaceTheme = applyWorkspaceTheme;

  /* ── Onboarding: name ────────────────────────────────────────────── */
  views.name = () => {
    const ws = S.mine;
    let touched = false;
    const input = h('input', { id: 'pref-name', name: 'pref-name', type: 'text', autocomplete: 'given-name', maxlength: '60', value: ws.profile.preferredName || '', 'aria-describedby': 'pref-hint', oninput: () => { touched = true; err.textContent = ''; } });
    const hint = h('p', { class: 'hint', id: 'pref-hint' }, 'Only Folio uses this, to greet you. Your studio name and byline come later.');
    const err = h('p', { class: 'field-error', role: 'alert' });
    const done = (name) => { ws.profile.preferredName = name; ws.onboarding.stage = 'welcome'; Save.touch(); go('welcome'); };
    Host.suggestedName().then((n) => {
      if (n && !touched && !input.value && input.isConnected) { input.value = n; hint.textContent = 'Suggested from your Claude account. Edit it or clear it.'; }
    });
    return h('section', { class: 'onb' },
      h('p', { class: 'eyebrow' }, 'Your studio'),
      h('h1', { class: 'display' }, CFG.welcome.nameQuestion),
      h('form', { class: 'onb-form', novalidate: true, onsubmit: (e) => { e.preventDefault(); const v = input.value.trim(); if (!v) { err.textContent = 'Type a name, or choose Skip.'; input.focus(); return; } done(v); } },
        h('label', { class: 'label', for: 'pref-name' }, 'Your name'), input, hint, err,
        h('div', { class: 'row' }, h('button', { type: 'submit', class: 'btn primary' }, 'Continue'),
          h('button', { type: 'button', class: 'btn quiet', onclick: () => done('') }, 'Skip'))));
  };

  /* ── Onboarding: welcome and the three introductions ─────────────── */
  views.welcome = () => {
    const ws = S.mine, name = ws.profile.preferredName;
    const choose = (mode) => {
      const ob = ws.onboarding; ob.mode = mode;
      if (mode === 'explore') { ob.stage = ob.done ? 'done' : 'steps'; ob.voice = false; Save.touch(); go('desk'); return; }
      ob.stage = 'steps'; ob.voice = mode === 'spoken'; Save.touch();
      go('setup', { speakNow: mode === 'spoken' });
    };
    const opt = (mode, title, sub) => h('li', null, h('button', { type: 'button', class: 'choice', id: 'intro-' + mode, onclick: () => choose(mode) },
      h('span', { class: 'choice-title' }, title), h('span', { class: 'choice-sub' }, sub), icon('arrow', 18)));
    return h('section', { class: 'onb' },
      h('p', { class: 'eyebrow' }, 'Your studio'),
      h('h1', { class: 'display' }, name ? CFG.welcome.greeting.replace('{name}', name) : CFG.welcome.greetingNoName),
      h('p', { class: 'lead' }, name ? CFG.welcome.offer : CFG.welcome.offerNoName),
      h('ul', { class: 'choices' },
        opt('spoken', 'Start spoken walkthrough', 'I say each step aloud, then wait for you. No microphone needed.'),
        opt('read', 'Read the steps', 'The same five steps, in writing.'),
        opt('explore', 'Explore on my own', 'Go straight to your Desk. Setup stays under Help.')));
  };

  /* ── Onboarding: the five-step walkthrough ───────────────────────── */
  const STEPS = [
    { key: 'identity', name: 'Studio identity', say: 'What name would you like on your work?' },
    { key: 'logo', name: 'Logo', say: 'Add your logo. You can adjust its size and position on the cover.' },
    { key: 'color', name: 'Brand color', say: 'Choose your main brand color. If you use Pantone, you can save its exact reference here too.' },
    { key: 'project', name: 'First project', say: 'What are you planning first?' },
    { key: 'create', name: 'First creation', say: 'Add a photo and a title. Let’s see how they work across three formats.' }
  ];
  F.STEPS = STEPS;
  const draft = { title: '', photo: null };

  views.setup = (params) => {
    const ws = S.mine, ob = ws.onboarding, brand = ws.brand;
    const canvas = h('canvas', { class: 'stage-canvas', role: 'img', 'aria-label': 'Sample cover with your identity applied' });
    const cap = h('p', { class: 'stage-cap' });
    const stepHost = h('div', { class: 'setup-step' });
    const voiceBar = h('div', { class: 'voice-bar' });
    const voiceNote = h('p', { class: 'hint', role: 'status' });
    let info = null, advice = h('div');

    const repaint = async () => {
      const proj = F.PROJECTS[ob.project] || {};
      const piece = F.Sample.previewPiece(F.snapLook(brand), { title: draft.title || 'After the Light', photo: draft.photo || 's:atl', kicker: draft.photo ? (proj.kicker || '') : 'Sample photo' });
      info = await F.paint(canvas, piece, { scale: 0.75 });
      cap.textContent = draft.photo ? 'Your cover, with your identity applied' : 'Sample cover · your identity applied';
      if (STEPS[ob.step].key === 'logo') renderAdvice();
    };
    const renderAdvice = () => {
      advice.replaceChildren();
      if (info && info.logoLow && brand.logos.primary) {
        const swap = brand.logos.alternate && (brand.logo.variant === 'alternate' ? 'primary' : 'alternate');
        advice.append(h('div', { class: 'advice' }, h('p', null, 'Your logo is hard to see on this photo.'),
          swap ? h('button', { type: 'button', class: 'btn small', onclick: () => { brand.logo.variant = swap; Save.touch(); repaint(); } }, 'Use the other version') : null,
          h('button', { type: 'button', class: 'btn small', onclick: () => { brand.logo.plate = true; Save.touch(); repaint(); toast('Backing plate added. Change it any time in Brand → Logos.'); } }, 'Add a backing plate')));
      }
    };
    const guide = (el) => { stepHost.querySelectorAll('.is-guided').forEach((n) => n.classList.remove('is-guided')); if (el) el.classList.add('is-guided'); };

    const speak = async () => {
      if (!ob.voice) return;
      const r = await N.speak(STEPS[ob.step].say);
      if (r === 'unavailable') {
        ob.voice = false; Save.touch();
        voiceNote.textContent = 'Audio isn’t available here, so the steps continue in writing.';
        drawVoice();
      }
    };
    const drawVoice = () => {
      const b = (label, ic, fn, id) => h('button', { type: 'button', class: 'btn quiet small', id, onclick: fn }, icon(ic, 16), label);
      voiceBar.replaceChildren();
      if (ob.voice) {
        voiceBar.append(
          N.state === 'paused' ? b('Resume', 'play', () => N.resume(), 'voice-resume') : b('Pause', 'pause', () => N.pause(), 'voice-pause'),
          b('Replay step', 'replay', () => speak(), 'voice-replay'),
          b('Turn off voice', 'mute', () => { N.stop(); ob.voice = false; Save.touch(); drawVoice(); }, 'voice-off'));
      } else {
        voiceBar.append(b('Turn on voice', 'sound', () => { ob.voice = true; voiceNote.textContent = ''; Save.touch(); drawVoice(); speak(); }, 'voice-on'));
      }
    };
    F.onLeave(N.onChange(() => { if (voiceBar.isConnected) drawVoice(); }));

    const goStep = (i, fromClick) => {
      N.stop(); // never let one step's narration run into the next
      if (i >= STEPS.length) return;
      ob.step = Math.max(0, i); Save.touch();
      drawStep();
      if (fromClick) speak();
    };

    const drawStep = () => {
      const st = STEPS[ob.step];
      let onContinue = () => goStep(ob.step + 1, true);
      const cont = h('button', { type: 'button', class: 'btn primary', id: 'step-continue', onclick: () => onContinue() }, 'Continue');
      const skip = h('button', { type: 'button', class: 'btn quiet', id: 'step-skip', onclick: () => (ob.step === STEPS.length - 1 ? finishLater() : goStep(ob.step + 1, true)) }, 'Skip this step');
      const back = ob.step > 0 ? h('button', { type: 'button', class: 'btn quiet', onclick: () => goStep(ob.step - 1, true) }, 'Back') : null;
      let body, target;

      if (st.key === 'identity') {
        let prev = brand.byline;
        const inp = h('input', { id: 'setup-byline', type: 'text', maxlength: '120', autocomplete: 'organization', value: brand.byline, placeholder: 'Studio or your own name',
          oninput: () => { brand.byline = inp.value; if (!brand.studioName || brand.studioName === prev) brand.studioName = inp.value; prev = inp.value; cont.disabled = !inp.value.trim(); Save.touch(); repaint(); } });
        cont.disabled = !brand.byline.trim();
        body = h('div', { class: 'field' }, h('label', { class: 'label', for: 'setup-byline' }, 'Name on your work'), inp,
          h('p', { class: 'hint' }, 'This becomes your public byline. Your studio name, tagline and contact details live in Brand.'));
        target = inp;
      } else if (st.key === 'logo') {
        const has = !!brand.logos.primary;
        const shown = () => { Save.touch(); drawStep(); repaint(); canvas.classList.remove('flash'); void canvas.offsetWidth; canvas.classList.add('flash'); };
        // The brand color comes in the next step, so the maker offers light and dark here.
        const make = F.logoMakerButton({ brand, done: shown }, 'setup-logo-make');
        make.addEventListener('click', () => N.stop());
        const pick = h('button', { type: 'button', class: 'btn', id: 'setup-logo', onclick: () => F.filePicker('image/png,image/svg+xml,image/webp,.svg', async (f) => {
          try { const rec = await F.Assets.add(f, 'logo'); brand.logos.primary = rec.id; brand.logo.plate = false; brand.logo.variant = 'primary'; shown(); }
          catch (e) { toast(e.message, { kind: 'bad' }); }
        }) }, icon('plus', 16), has ? 'Replace logo' : 'Choose logo file');
        const size = h('input', { id: 'setup-logo-size', type: 'range', min: '0.5', max: '2', step: '0.05', value: brand.logo.scale, disabled: !has, oninput: () => { brand.logo.scale = +size.value; Save.touch(); repaint(); } });
        const posBtns = [['tl', 'Top left'], ['tr', 'Top right'], ['bl', 'Bottom left'], ['br', 'Bottom right']].map(([k, l]) =>
          h('button', { type: 'button', class: 'seg-btn', 'aria-pressed': String(brand.logo.pos === k), disabled: !has, onclick: () => { brand.logo.pos = k; Save.touch(); drawStep(); repaint(); } }, l));
        const both = h('div', { class: 'row wrap fit' }, pick, make);
        cont.disabled = !has;
        body = h('div', { class: 'stack' }, h('div', null, both, h('p', { class: 'hint mk-hint' }, 'Choose a transparent PNG or SVG, or let Folio set your name as a logo.')),
          h('div', { class: 'field' }, h('label', { class: 'label', for: 'setup-logo-size' }, 'Size'), size),
          h('div', { class: 'field' }, h('span', { class: 'label', id: 'pos-l' }, 'Position'), h('div', { class: 'seg', role: 'group', 'aria-labelledby': 'pos-l' }, posBtns)), advice);
        target = both;
      } else if (st.key === 'color') {
        const sw = primarySwatch(brand);
        const starter = ((window.FOLIO_CONFIG.starterTheme.colors || []).find((x) => x.role === 'primary') || {});
        const named = () => { if (sw.name === starter.name && sw.hex !== starter.hex) sw.name = 'Brand color'; };
        const col = h('input', { id: 'setup-color', type: 'color', value: (sw.hex || '#2145D8').toLowerCase(), oninput: () => { sw.hex = col.value.toUpperCase(); hex.value = sw.hex; named(); Save.touch(); repaint(); F.applyWorkspaceTheme(); } });
        const hex = h('input', { id: 'setup-hex', type: 'text', value: sw.hex, maxlength: '7', spellcheck: 'false', class: 'mono', 'aria-label': 'HEX value',
          oninput: () => { const c = R.parseHex(hex.value); if (c) { sw.hex = R.toHex(c); col.value = sw.hex.toLowerCase(); named(); Save.touch(); repaint(); } } });
        const pan = h('input', { id: 'setup-pantone', type: 'text', value: sw.pantone, maxlength: '60', placeholder: 'e.g. PANTONE 186 C', oninput: () => { sw.pantone = pan.value; Save.touch(); } });
        body = h('div', { class: 'stack' },
          h('div', { class: 'field' }, h('label', { class: 'label', for: 'setup-color' }, 'Main brand color'), h('div', { class: 'row' }, col, hex)),
          h('div', { class: 'field' }, h('label', { class: 'label', for: 'setup-pantone' }, 'Pantone reference (optional)'), pan,
            h('p', { class: 'hint' }, 'Saved exactly as you type it. It is kept separately from the screen color above.')));
        target = col;
      } else if (st.key === 'project') {
        body = h('ul', { class: 'choices compact', id: 'setup-project' }, Object.keys(F.PROJECTS).map((k) => h('li', null,
          h('button', { type: 'button', class: 'choice', 'aria-pressed': String(ob.project === k), onclick: () => { ob.project = k; Save.touch(); goStep(ob.step + 1, true); repaint(); } },
            h('span', { class: 'choice-title' }, F.PROJECTS[k].label), icon('arrow', 18)))));
        cont.hidden = !ob.project;
        target = body;
      } else {
        const title = h('input', { id: 'setup-title', type: 'text', maxlength: '120', value: draft.title, placeholder: 'A title or one idea', oninput: () => { draft.title = title.value; cont.disabled = !title.value.trim(); repaint(); } });
        const pick = h('button', { type: 'button', class: 'btn', id: 'setup-photo', onclick: () => F.filePicker('image/jpeg,image/png,image/webp', async (f) => {
          photoHint.textContent = 'Adding your photo…';
          const adding = draft.adding = F.Assets.add(f, 'photo');
          try { const rec = await adding; draft.photo = rec.id; pick.lastChild.textContent = 'Replace photo'; photoHint.textContent = 'Photo added. Your original file is kept untouched.'; repaint(); } catch (e) { photoHint.textContent = 'JPEG, PNG or WebP. You can add it later.'; toast(e.message, { kind: 'bad' }); }
        }) }, icon('photo', 16), draft.photo ? 'Replace photo' : 'Choose photo');
        const photoHint = h('span', { class: 'hint', role: 'status' }, draft.photo ? 'Photo added. Your original file is kept untouched.' : 'JPEG, PNG or WebP. You can add it later.');
        cont.textContent = 'Preview my week'; cont.id = 'preview-my-week'; cont.disabled = !draft.title.trim();
        onContinue = finishCreate;
        body = h('div', { class: 'stack' },
          h('div', { class: 'row' }, pick, photoHint),
          h('div', { class: 'field' }, h('label', { class: 'label', for: 'setup-title' }, 'Title or idea'), title));
        target = pick;
      }
      stepHost.replaceChildren(
        h('ol', { class: 'rail', 'aria-label': 'Setup steps' }, STEPS.map((s, i) => h('li', { 'aria-current': i === ob.step ? 'step' : null, class: i < ob.step ? 'is-done' : '' }, h('span', { class: 'rail-n' }, i + 1), h('span', { class: 'rail-t' }, s.name)))),
        h('p', { class: 'eyebrow' }, `Step ${ob.step + 1} of ${STEPS.length} · ${st.name}`),
        h('h1', { class: 'guide-copy', id: 'guide-copy' }, st.say),
        body,
        h('div', { class: 'row step-actions' }, cont, skip, back),
        voiceBar, voiceNote);
      drawVoice();
      guide(target);
    };

    const finishLater = () => { N.stop(); go('desk'); };
    const finishCreate = async () => {
      N.stop();
      // A photo still being read belongs in the drafts: wait for it, and stay here if it fails.
      const adding = draft.adding; draft.adding = null;
      if (adding) { document.getElementById('preview-my-week').disabled = true; try { draft.photo = (await adding).id; } catch (e) { const b = document.getElementById('preview-my-week'); if (b) b.disabled = false; return; } }
      if (S.route !== 'setup') return;
      const set = F.createSet({ title: draft.title.trim(), photo: draft.photo, project: ob.project || 'scratch' });
      await F.fitLogos(set);
      ob.done = true; ob.stage = 'done';
      if (!ob.firstResultMs) ob.firstResultMs = Date.now() - ws.createdAt;
      draft.title = ''; draft.photo = null;
      Save.touch();
      go('edit', { id: set[0].id });
      const dated = set.filter((p) => p.date);
      toast(dated.length ? `Three drafts made and placed on your week: ${dated.map((p) => F.fmt(p.date, { weekday: 'short' })).join(', ')}.` : 'Three drafts made from one photo and one title.');
    };

    drawStep(); repaint();
    if (params && params.speakNow) speak(); // still inside the buyer's click
    return h('div', { class: 'setup' },
      h('aside', { class: 'setup-stage', 'aria-label': 'Live preview' }, h('div', { class: 'stage-frame' }, canvas), cap),
      stepHost);
  };
  function primarySwatch(brand) {
    let sw = brand.colors.find((c) => c.role === 'primary');
    if (!sw) { sw = { id: F.uid(), name: 'Primary', hex: '#2145D8', pantone: '', role: 'primary' }; brand.colors.unshift(sw); }
    return sw;
  }

  /* ── New content set ("Preview my week") ─────────────────────────── */
  function newSetDialog(pre) {
    pre = pre || {};
    const st = { title: pre.title || '', photo: pre.photo || null, project: pre.project || (W().onboarding.project) || 'week', style: F.SET_STYLES[pre.style] ? pre.style : 'classic' };
    const prev = h('div', { class: 'pick-prev' });
    /* Each style is shown on the buyer's own photo, title and kit. */
    const styles = h('div', { class: 'style-pick', role: 'group', 'aria-labelledby': 'ns-style-l' });
    const drawStyles = () => styles.replaceChildren(...Object.keys(F.SET_STYLES).map((k) => {
      const s = F.SET_STYLES[k], fmt = s.first || 'cover', words = st.title.trim() || 'Your title', piece = F.newPiece(fmt, { title: words, quote: words, photo: st.photo });
      if (s.use[fmt]) F.setLayout(piece, s.use[fmt]);
      return h('button', { type: 'button', class: 'style-opt', id: 'ns-style-' + k, 'aria-pressed': String(st.style === k), onclick: () => { st.style = k; styles.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.id === 'ns-style-' + k))); } },
        F.thumb(piece, 120), h('span', { class: 'style-name' }, s.label), h('span', { class: 'hint' }, s.note));
    }));
    let styleTimer = null;
    const drawPrev = async () => {
      drawStyles();
      prev.replaceChildren();
      if (!st.photo) { prev.append(h('span', { class: 'hint' }, 'No photo yet')); return; }
      const a = await F.Assets.get(st.photo); if (a) { const i = h('img', { alt: 'Chosen photo', src: a.url }); prev.replaceChildren(i); }
    };
    const title = h('input', { id: 'ns-title', type: 'text', maxlength: '120', value: st.title, placeholder: 'A title or one idea', oninput: () => { st.title = title.value; d.querySelector('#ns-go').disabled = !st.title.trim(); clearTimeout(styleTimer); styleTimer = setTimeout(drawStyles, 300); } });
    const proj = h('select', { id: 'ns-project', onchange: () => (st.project = proj.value) }, Object.keys(F.PROJECTS).map((k) => h('option', { value: k, selected: k === st.project }, F.PROJECTS[k].label)));
    const body = h('div', { class: 'stack' },
      h('p', null, 'One photo and one title become a carousel cover, a vertical story and a quote card, each composed separately.'),
      h('div', { class: 'row' }, prev, h('button', { type: 'button', class: 'btn', id: 'ns-photo', onclick: () => F.filePicker('image/jpeg,image/png,image/webp', async (f) => {
        try { st.photo = (await (st.adding = F.Assets.add(f, 'photo'))).id; drawPrev(); } catch (e) { toast(e.message, { kind: 'bad' }); } }) }, icon('photo', 16), 'Choose photo')),
      h('div', { class: 'field' }, h('label', { class: 'label', for: 'ns-title' }, 'Title or idea'), title),
      h('div', { class: 'field' }, h('span', { class: 'label', id: 'ns-style-l' }, 'Style'), styles),
      h('div', { class: 'field' }, h('label', { class: 'label', for: 'ns-project' }, 'What is it for?'), proj));
    const d = dialog({ title: 'Preview my week', wide: true, body, actions: [
      { label: 'Cancel' },
      { label: 'Preview my week', kind: 'primary', id: 'ns-go', disabled: !st.title.trim(), onClick: async () => {
        const btn = d.querySelector('#ns-go'); btn.disabled = true;
        if (st.adding) { try { st.photo = (await st.adding).id; } catch (e) { st.adding = null; btn.disabled = false; return false; } }
        if (!d.isConnected) return; // closed while the photo was being read
        const set = F.createSet({ title: st.title.trim(), photo: st.photo, project: st.project, style: st.style, startDate: pre.startDate });
        await F.fitLogos(set);
        if (pre.ideaId) W().ideas = W().ideas.filter((i) => i.id !== pre.ideaId);
        const ob = W().onboarding; if (!ob.firstResultMs && S.mode === 'mine') ob.firstResultMs = Date.now() - S.mine.createdAt;
        Save.touch();
        if (pre.stay) { refresh(); toast('Three drafts added to your week.'); } else go('edit', { id: (set.find((x) => x.format === F.SET_STYLES[st.style].first) || set[0]).id });
      } }] });
    drawPrev();
    setTimeout(() => title.focus(), 30);
  }
  F.newSetDialog = newSetDialog;

  /* ── Piece actions shared by Desk and Week ───────────────────────── */
  const statusPill = (p) => { const s = F.status(p); return h('span', { class: 'pill is-' + s.key }, s.label); };
  F.statusPill = statusPill;
  function touchPiece(p) { p.updatedAt = Date.now(); Save.touch(); }
  function movePiece(p, date, quiet) {
    const was = p.date; p.date = date; touchPiece(p); refresh();
    if (!quiet) toast(date ? `Moved to ${F.fmtDay(date)}.` : 'Removed from the schedule.', { action: { label: 'Undo', fn: () => movePiece(p, was, true) } });
  }
  function moveDialog(p, base) {
    const start = F.weekStart(base || p.date || today());
    const input = h('input', { id: 'move-date', type: 'date', value: p.date || today() });
    const chips = h('div', { class: 'chips' }, Array.from({ length: 7 }, (_, i) => addDays(start, i)).map((d) =>
      h('button', { type: 'button', class: 'chip', onclick: () => { input.value = d; } }, F.fmt(d, { weekday: 'short', day: 'numeric' }))));
    dialog({ title: 'Move to date', body: h('div', { class: 'stack' }, h('p', null, `“${F.pieceName(p)}” keeps its words, crop and layout. Only the date changes.`),
      h('div', { class: 'field' }, h('label', { class: 'label', for: 'move-date' }, 'Date'), input), chips),
      actions: [{ label: 'Cancel' }, p.date ? { label: 'Unschedule', onClick: () => movePiece(p, null) } : null,
        { label: 'Move', kind: 'primary', id: 'move-go', onClick: () => { if (!F.validDate(input.value)) { toast('Choose a date first.', { kind: 'bad' }); return false; } movePiece(p, input.value); } }].filter(Boolean) });
  }
  function duplicatePiece(p, o) {
    const copy = F.clone(p);
    Object.assign(copy, { id: F.uid(), pinned: false, exportedAt: null, publishedAt: null, createdAt: Date.now(), updatedAt: Date.now() }, o || {});
    W().pieces.push(copy); Save.touch(); return copy;
  }
  function pieceMenu(p, anchor) {
    const w = W();
    menu(anchor, [
      { label: 'Open', fn: () => go('edit', { id: p.id }) },
      { label: 'Move to date…', fn: () => moveDialog(p) },
      { label: 'Duplicate', fn: () => { duplicatePiece(p); refresh(); toast('Duplicated. The copy starts as a draft.'); } },
      p.photo ? { label: 'Reuse photo in a new piece', fn: () => {
        const n = F.newPiece(p.format === 'quote' ? 'cover' : p.format, { photo: p.photo, date: null }); w.pieces.push(n); Save.touch(); go('edit', { id: n.id, focus: 'title' }); } } : null,
      { label: p.pinned ? 'Unpin from Desk' : 'Pin to Desk', fn: () => { w.pieces.forEach((x) => (x.pinned = x === p ? !p.pinned : false)); Save.touch(); refresh(); } },
      p.publishedAt ? { label: 'Clear published mark', fn: () => { p.publishedAt = null; touchPiece(p); refresh(); } }
        : { label: 'Mark published', fn: () => { p.publishedAt = Date.now(); touchPiece(p); refresh(); toast('Marked published. Folio records this; it does not post for you.'); } },
      { label: 'Delete…', danger: true, fn: () => {
        const i = w.pieces.indexOf(p); w.pieces.splice(i, 1); Save.touch(); refresh();
        toast(`Deleted “${F.pieceName(p)}”.`, { ms: 8000, action: { label: 'Undo', fn: () => { w.pieces.splice(i, 0, p); Save.touch(); refresh(); } } });
      } }
    ]);
  }
  F.pieceMenu = pieceMenu; F.moveDialog = moveDialog; F.duplicatePiece = duplicatePiece;

  /* ── Desk ────────────────────────────────────────────────────────── */
  views.desk = () => {
    const w = W(), f = F.featured(w), ob = w.onboarding;
    const head = h('header', { class: 'desk-head' },
      h('p', { class: 'eyebrow' }, F.fmtDay(today())),
      h('div', { class: 'desk-title' }, h('h1', { class: 'display' }, 'On your desk'),
        S.mode === 'mine' ? h('button', { type: 'button', class: 'btn small', id: 'desk-ideas', onclick: () => go('ideas') }, 'Give me ideas') : null));
    const mainCol = h('section', { class: 'desk-main', 'aria-labelledby': 'desk-piece-title' }, head);

    if (!f) {
      mainCol.append(h('div', { class: 'feature is-empty' },
        h('div', { class: 'blank-sheet', 'aria-hidden': 'true' }, h('span', { class: 'cm tl' }), h('span', { class: 'cm tr' }), h('span', { class: 'cm bl' }), h('span', { class: 'cm br' }),
          h('p', null, 'One photo.', h('br'), 'One title.', h('br'), 'Three pieces.')),
        h('div', { class: 'feature-text' },
          h('p', { class: 'reason' }, 'Nothing on your desk yet'),
          h('h2', { class: 'feature-title', id: 'desk-piece-title' }, 'Start with one photo and one title.'),
          h('p', { class: 'feature-note' }, 'Folio lays them out as a carousel cover, a vertical story and a quote card, in your name and colors.'),
          h('div', { class: 'row' },
            h('button', { type: 'button', class: 'btn primary', id: 'create-first', onclick: () => newSetDialog() }, 'Create my first draft'),
            CFG.sample.enabled && S.mode === 'mine' ? h('button', { type: 'button', class: 'btn', id: 'explore-sample', onclick: enterSample }, 'Explore the sample studio') : null))));
    } else {
      const act = F.primaryAction(f), F0 = R.FORMATS[f.format], left = F.todo(f);
      const cv = F.thumb(f, f.format === 'story' ? 300 : 440);
      cv.classList.add('feature-canvas');
      const open = () => go('edit', { id: f.id, focus: act.focus });
      mainCol.append(h('div', { class: 'feature fmt-' + f.format },
        h('a', { class: 'feature-figure', href: '#edit', 'aria-label': `Open ${F.pieceName(f)}`, onclick: (e) => { e.preventDefault(); go('edit', { id: f.id }); } }, cv,
          f.sample ? h('span', { class: 'tag' }, 'Sample') : null),
        h('div', { class: 'feature-text' },
          h('p', { class: 'reason', id: 'desk-reason' }, F.reason(f)),
          h('h2', { class: 'feature-title', id: 'desk-piece-title' }, F.pieceName(f)),
          h('p', { class: 'feature-meta' }, statusPill(f), h('span', null, `${F0.label} · ${F0.size}`)),
          h('p', { class: 'feature-note', id: 'desk-remaining' }, left.length ? 'Still to do: ' + left.map((t) => t.short.replace(' still needed', '')).join(', ') + '.' : f.exportedAt ? 'Exported. Mark it published once it is live.' : 'Everything is in place. Review it, then export.'),
          h('div', { class: 'row' },
            h('button', { type: 'button', class: 'btn primary', id: 'desk-action', onclick: open }, act.label),
            h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'More actions for this piece', 'aria-haspopup': 'menu', onclick: (e) => pieceMenu(f, e.currentTarget) }, icon('more')),
            f.pinned ? h('span', { class: 'hint pinned' }, icon('pin', 14), 'Pinned') : null))));
    }

    // Right column: the week ahead, capture, inbox
    const t = today(), ahead = w.pieces.filter((p) => p !== f && p.date && p.date >= t && p.date <= addDays(t, 7)).sort((a, b) => (a.date < b.date ? -1 : 1)).slice(0, 5);
    const side = h('aside', { class: 'desk-side' });
    if (S.mode === 'mine' && !ob.done) {
      side.append(h('div', { class: 'resume' }, h('p', null, h('strong', null, 'Setup'), ` · step ${Math.min(ob.step + 1, 5)} of 5 is waiting.`),
        h('button', { type: 'button', class: 'btn small', id: 'resume-setup', onclick: () => { ob.stage = 'steps'; go('setup'); } }, 'Resume setup')));
    }
    side.append(h('section', { 'aria-labelledby': 'ahead-h' },
      h('div', { class: 'side-head' }, h('h2', { id: 'ahead-h', class: 'side-title' }, 'The week ahead'), h('a', { href: '#week', class: 'link', onclick: (e) => { e.preventDefault(); go('week'); } }, 'Open Week')),
      ahead.length ? h('ul', { class: 'ahead' }, ahead.map((p) => h('li', null, h('button', { type: 'button', class: 'ahead-row', onclick: () => go('edit', { id: p.id }) },
        F.thumb(p, 56), h('span', { class: 'ahead-text' }, h('span', { class: 'ahead-when' }, `${F.whenWord(p.date)} · ${R.FORMATS[p.format].label}`), h('span', { class: 'ahead-title' }, F.pieceName(p))), statusPill(p)))))
        : h('p', { class: 'hint' }, w.pieces.length ? 'Nothing else is scheduled for the next seven days.' : 'Scheduled pieces appear here.')));

    const idea = { photo: null };
    const it = h('input', { id: 'idea-title', type: 'text', maxlength: '160', placeholder: 'A title, a line, a thought' });
    const note = h('textarea', { id: 'idea-note', rows: '2', maxlength: '1000', placeholder: 'Optional note' });
    const photoBtn = h('button', { type: 'button', class: 'btn small', onclick: () => F.filePicker('image/jpeg,image/png,image/webp', async (file) => {
      try { idea.photo = (await F.Assets.add(file, 'photo')).id; photoBtn.lastChild.textContent = 'Photo added'; } catch (e) { toast(e.message, { kind: 'bad' }); } }) }, icon('photo', 16), h('span', null, 'Add photo'));
    side.append(h('section', { 'aria-labelledby': 'cap-h' },
      h('h2', { id: 'cap-h', class: 'side-title' }, 'Capture an idea'),
      h('form', { class: 'capture', id: 'capture', onsubmit: (e) => {
        e.preventDefault();
        if (!it.value.trim() && !note.value.trim() && !idea.photo) { it.focus(); toast('Add a title, a note or a photo first.'); return; }
        w.ideas.unshift({ id: F.uid(), title: it.value.trim(), note: note.value.trim(), photo: idea.photo, createdAt: Date.now() });
        Save.touch(); refresh(); toast('Idea kept in your inbox.');
      } },
        h('label', { class: 'sr-only', for: 'idea-title' }, 'Idea'), it, h('label', { class: 'sr-only', for: 'idea-note' }, 'Note'), note,
        h('div', { class: 'row' }, photoBtn, h('button', { type: 'submit', class: 'btn small', id: 'idea-save' }, 'Keep idea')))));
    if (w.ideas.length) side.append(inbox(w, 4));
    return h('div', { class: 'desk' }, mainCol, side);
  };
  function inbox(w, max) {
    const list = w.ideas.slice(0, max || 99);
    return h('section', { class: 'inbox', 'aria-labelledby': 'inbox-h' },
      h('h2', { id: 'inbox-h', class: 'side-title' }, `Idea inbox · ${w.ideas.length}`),
      h('ul', { class: 'ideas' }, list.map((i) => h('li', { class: 'idea' },
        h('div', { class: 'idea-text' }, h('p', { class: 'idea-title' }, i.title || (i.photo ? 'Photo idea' : 'Untitled idea')), i.note ? h('p', { class: 'hint' }, i.note) : null, i.photo ? h('p', { class: 'hint' }, 'Photo attached') : null),
        h('div', { class: 'row' },
          h('button', { type: 'button', class: 'btn small', onclick: () => newSetDialog({ title: i.title, photo: i.photo, ideaId: i.id }) }, 'Make three formats'),
          h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'More actions for this idea', 'aria-haspopup': 'menu', onclick: (e) => menu(e.currentTarget, [
            { label: 'Add to week…', fn: () => {
              const input = h('input', { id: 'idea-date', type: 'date', value: addDays(today(), 1) });
              dialog({ title: 'Add to week', body: h('div', { class: 'stack' }, h('p', null, 'Folio makes the three formats and schedules them from this date.'), h('div', { class: 'field' }, h('label', { class: 'label', for: 'idea-date' }, 'First date'), input)),
                actions: [{ label: 'Cancel' }, { label: 'Next', kind: 'primary', onClick: () => { if (!F.validDate(input.value)) return false; setTimeout(() => newSetDialog({ title: i.title, photo: i.photo, ideaId: i.id, startDate: input.value, stay: true }), 0); } }] });
            } },
            { label: 'Delete idea', danger: true, fn: () => { const k = w.ideas.indexOf(i); w.ideas.splice(k, 1); Save.touch(); refresh(); toast('Idea deleted.', { action: { label: 'Undo', fn: () => { w.ideas.splice(k, 0, i); Save.touch(); refresh(); } } }); } }
          ]) }, icon('more')))))),
      w.ideas.length > list.length ? h('a', { href: '#week', class: 'link', onclick: (e) => { e.preventDefault(); go('week'); } }, `See all ${w.ideas.length} in Week`) : null);
  }

  /* ── Week ────────────────────────────────────────────────────────── */
  let weekBase = null;
  views.week = (params) => {
    const w = W();
    if (params && params.base) weekBase = params.base;
    const start = F.weekStart(weekBase || today()), days = Array.from({ length: 7 }, (_, i) => addDays(start, i)), t = today();
    const nav = (n) => { weekBase = addDays(start, n); refresh(); };
    const card = (p) => h('article', { class: 'card', draggable: true, 'data-id': p.id,
      ondragstart: (e) => { e.dataTransfer.setData('text/plain', p.id); e.dataTransfer.effectAllowed = 'move'; },
    },
      h('button', { type: 'button', class: 'card-open', onclick: () => go('edit', { id: p.id }) }, F.thumb(p, 150),
        h('span', { class: 'card-title' }, F.pieceName(p))),
      h('div', { class: 'card-meta' }, h('span', { class: 'card-fmt' }, R.FORMATS[p.format].label), statusPill(p),
        h('button', { type: 'button', class: 'icon-btn', 'aria-label': `Actions for ${F.pieceName(p)}`, 'aria-haspopup': 'menu', onclick: (e) => pieceMenu(p, e.currentTarget) }, icon('more'))));
    const dropZone = (el, date) => {
      el.addEventListener('dragover', (e) => { e.preventDefault(); el.classList.add('is-over'); });
      el.addEventListener('dragleave', () => el.classList.remove('is-over'));
      el.addEventListener('drop', (e) => { e.preventDefault(); el.classList.remove('is-over'); const p = w.pieces.find((x) => x.id === e.dataTransfer.getData('text/plain')); if (p && p.date !== date) movePiece(p, date); });
      return el;
    };
    const grid = h('div', { class: 'week-grid' }, days.map((d) => {
      const ps = w.pieces.filter((p) => p.date === d);
      return dropZone(h('section', { class: 'day' + (d === t ? ' is-today' : '') + (ps.length ? '' : ' is-empty'), 'aria-label': F.fmtDay(d), 'data-date': d },
        h('h2', { class: 'day-head' }, h('span', { class: 'day-name' }, F.fmt(d, { weekday: 'short' })), h('span', { class: 'day-num' }, F.fmt(d, { day: 'numeric' })), d === t ? h('span', { class: 'day-today' }, 'Today') : null),
        ps.length ? ps.map(card) : h('p', { class: 'day-none' }, 'Nothing planned')), d);
    }));
    const loose = w.pieces.filter((p) => !p.date);
    const inView = w.pieces.some((p) => p.date && days.includes(p.date));
    const dated = w.pieces.filter((p) => p.date).map((p) => p.date).sort();
    const nextDate = inView ? null : (dated.find((d) => d > days[6]) || dated.slice().reverse().find((d) => d < days[0]) || null);
    const jump = nextDate ? h('p', { class: 'week-jump' }, 'Nothing is planned in this week. ',
      h('button', { type: 'button', class: 'link', id: 'week-jump', onclick: () => { weekBase = nextDate; refresh(); } },
        `${nextDate > days[6] ? 'Next' : 'Last'} planned piece: ${F.fmtDay(nextDate)}`)) : null;
    return h('div', { class: 'week' },
      h('header', { class: 'week-head' },
        h('div', null, h('p', { class: 'eyebrow' }, 'Week'), h('h1', { class: 'display small' }, `${F.fmt(days[0], { day: 'numeric', month: 'long' })} – ${F.fmt(days[6], { day: 'numeric', month: 'long' })}`)),
        h('div', { class: 'row' },
          h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Previous week', onclick: () => nav(-7) }, icon('left')),
          h('button', { type: 'button', class: 'btn small', onclick: () => { weekBase = today(); refresh(); } }, 'This week'),
          h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Next week', onclick: () => nav(7) }, icon('right')),
          h('button', { type: 'button', class: 'btn primary small', id: 'week-new', onclick: () => newSetDialog() }, icon('plus', 16), 'New set'))),
      h('p', { class: 'hint week-hint' }, 'Drag a piece to another day, or use its menu and choose Move to date.'),
      jump,
      grid,
      dropZone(h('section', { class: 'loose', 'aria-labelledby': 'loose-h' },
        h('h2', { id: 'loose-h', class: 'side-title' }, `Not scheduled · ${loose.length}`),
        loose.length ? h('div', { class: 'loose-row' }, loose.map(card)) : h('p', { class: 'hint' }, 'Drafts without a date wait here. Drop a piece here to unschedule it.')), null),
      w.ideas.length ? inbox(w) : null);
  };

  /* ── Boot ────────────────────────────────────────────────────────── */
  async function boot() {
    await Store.open();
    let raw = null;
    try { raw = await Store.getKV('workspace'); } catch (e) {}
    S.mine = raw ? F.normalize(raw) : F.newWorkspace();
    Save.set(Store.persistent ? 'saved' : 'memory');
    applyWorkspaceTheme();
    R.loadFonts();
    const st = S.mine.onboarding.stage;
    document.getElementById('boot').remove();
    go(st === 'name' ? 'name' : st === 'welcome' ? 'welcome' : 'desk'); // returning buyers land on their Desk
  }
  F.boot = boot;
})();
