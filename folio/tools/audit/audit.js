const fs = require('fs');
const { open, pick, settle, SH, FX, URL, chromium } = require('./lib');
const OUT = require('path').join(__dirname, '../../deliverables/');
const R = []; const rec = (id, ok, note) => { R.push({ id, ok, note }); console.log((ok ? 'PASS ' : 'FAIL ') + id + ' — ' + note); };
const W = (page) => page.evaluate(() => JSON.parse(JSON.stringify(Folio.W())));
const speech = (page) => page.evaluate(() => ({ n: __speech.calls.length, max: __speech.maxActive, active: __speech.active, cancels: __speech.cancels, pauses: __speech.pauses, resumes: __speech.resumes, last: (__speech.calls.slice(-1)[0] || {}).text }));
const spy = () => { const o = CanvasRenderingContext2D.prototype.fillText; window.__texts = []; CanvasRenderingContext2D.prototype.fillText = function (t) { if (window.__rec) window.__texts.push(String(t)); return o.apply(this, arguments); }; };
const blobTo = async (page, key, path) => { const b64 = await page.evaluate(async (k) => { const b = Folio[k].blob; const buf = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 8192) s += String.fromCharCode.apply(null, buf.subarray(i, i + 8192)); return btoa(s); }, key); fs.writeFileSync(path, Buffer.from(b64, 'base64')); return page.evaluate((k) => Folio[k].name, key); };
const pngSize = (path) => { const b = fs.readFileSync(path); return b.readUInt32BE(16) + 'x' + b.readUInt32BE(20); };
const saved = (page) => page.waitForFunction(() => /Saved/.test(document.getElementById('save-status')?.textContent || ''), null, { timeout: 5000 });
async function onboard(page, o = {}) {
  if (o.name) { await page.fill('#pref-name', o.name); await page.click('button[type=submit]'); } else await page.click('button:text-is("Skip")');
  await page.waitForSelector('#intro-spoken');
  await page.click(o.mode === 'read' ? '#intro-read' : '#intro-spoken'); await page.waitForSelector('#setup-byline');
  await page.fill('#setup-byline', o.byline || 'Marigold & Rye'); await page.click('#step-continue');
  await pick(page, '#setup-logo', o.logo || 'logo-white.png'); await settle(page, 500); await page.click('#step-continue');
  await page.fill('#setup-hex', o.hex || '#C2553A'); if (o.pantone !== '') await page.fill('#setup-pantone', o.pantone || 'PANTONE 7618 C'); await page.click('#step-continue');
  await page.click(`#setup-project li:nth-child(${o.project || 1}) button`);
  await pick(page, '#setup-photo', 'photo.jpg'); await page.fill('#setup-title', o.title || 'Five cups, one shelf');
  await page.click('#preview-my-week'); await page.waitForSelector('.ed-canvas'); await saved(page);
}
const T = {};
T.onboarding = async () => {
  // skipped name, audio waits for choice
  let { browser, page, errors } = await open();
  rec('onb.name-screen', (await page.textContent('#main h1')).trim() === 'What should I call you?' && (await page.inputValue('#pref-name')) === '', 'h1 exact; field empty with no host name');
  await page.click('button:text-is("Skip")'); await page.waitForSelector('#intro-spoken');
  const txt = await page.textContent('#main');
  rec('onb.skip-greeting', /Welcome to your studio/.test(txt) && !/Welcome, /.test(txt), 'skip → "Welcome to your studio"');
  let s = await speech(page); rec('onb.audio-waits', s.n === 0, `utterances before a choice: ${s.n}`);
  await page.evaluate(() => (window.__speakMs = 4000));
  await page.click('#intro-spoken'); await page.waitForSelector('#setup-byline'); await settle(page, 300);
  s = await speech(page); rec('onb.spoken-starts', s.n === 1 && /What name would you like on your work/.test(s.last), `first utterance: "${s.last}"`);
  rec('onb.written-visible', /What name would you like on your work\?/.test(await page.textContent('#main')), 'written instruction visible during speech');
  await page.click('#voice-pause'); await settle(page, 150); s = await speech(page); const p1 = s.pauses;
  await page.click('#voice-resume'); await settle(page, 150); s = await speech(page);
  rec('onb.pause-resume', p1 >= 1 && s.resumes >= 1, `pause calls ${p1}, resume calls ${s.resumes}`);
  await page.click('#voice-replay'); await settle(page, 300); s = await speech(page);
  rec('onb.replay', s.n === 2 && s.max === 1 && s.active === 1, `utterances ${s.n}, max simultaneous ${s.max}`);
  await page.click('#step-skip'); await settle(page, 300); s = await speech(page);
  rec('onb.skip-step', /Add your logo/.test(s.last) && s.max === 1, `after skip speaks: "${s.last}", max simultaneous ${s.max}`);
  await page.click('#voice-off'); await settle(page, 200); s = await speech(page);
  rec('onb.voice-off-stops', s.active === 0, `active after Turn off voice: ${s.active}`);
  const nBefore = s.n; await page.click('#step-skip'); await settle(page, 300); s = await speech(page);
  rec('onb.voice-off-silent', s.n === nBefore, 'next step silent with voice off');
  await page.click('#voice-on'); await settle(page, 300); s = await speech(page);
  rec('onb.voice-on', s.active === 1 && /brand color/.test(s.last), `voice back on speaks: "${s.last}"`);
  await page.click('text=Finish later'); await settle(page, 400); s = await speech(page);
  rec('onb.stop-on-exit', s.active === 0, `active after leaving setup: ${s.active}`);
  await saved(page).catch(() => {});
  await page.reload(); await page.waitForSelector('#resume-setup');
  rec('onb.returning-lands-desk', /#desk|index\.html$/.test(page.url()) && !!(await page.$('#resume-setup')), 'reload lands on Desk with Resume setup');
  await page.click('#resume-setup'); await page.waitForSelector('#setup-color');
  rec('onb.resume-place', !!(await page.$('#setup-color')), 'resume reopens at step 3 (brand color)');
  s = await speech(page); // after reload counters reset
  rec('onb.overlap', s.max <= 1, `max simultaneous utterances after resume: ${s.max}`);
  // Help → introductions
  await page.evaluate(() => Folio.go('help')); await settle(page, 500);
  const help = await page.textContent('#main');
  rec('help.intros', ['Welcome walkthrough', 'Your Desk', 'Your Week', 'Your Brand'].every((x) => help.includes(x)) && !!(await page.$('#help-open-week')) && !!(await page.$('#help-spoken')), 'four introductions with written text, Listen and Open links');
  const listen = await page.$$('button:has-text("Listen")'); await page.evaluate(() => (window.__speakMs = 3000));
  if (listen.length > 1) { await listen[0].click(); await settle(page, 200); await listen[1].click(); await settle(page, 200); }
  s = await speech(page); rec('help.no-overlap', listen.length >= 3 && s.max === 1, `${listen.length} Listen buttons; two started back to back → max simultaneous ${s.max}`);
  await page.click('#help-open-week'); await settle(page, 400); s = await speech(page);
  rec('help.open-link', /#week/.test(page.url()) && s.active === 0, 'Open link goes to Week and stops audio');
  rec('onb.errors', errors.length === 0, 'script errors: ' + JSON.stringify(errors));
  await browser.close();
  // chosen name + read mode
  ({ browser, page, errors } = await open());
  await page.fill('#pref-name', 'Mari'); await page.click('button[type=submit]'); await page.waitForSelector('#intro-read');
  rec('onb.chosen-greeting', /Welcome, Mari\./.test(await page.textContent('#main')), '"Welcome, Mari."');
  await page.click('#intro-read'); await page.waitForSelector('#setup-byline'); await settle(page, 300);
  s = await speech(page); rec('onb.read-silent', s.n === 0, `utterances in Read the steps: ${s.n}`);
  await browser.close();
  // host-supplied name suggestion (simulated host)
  ({ browser, page, errors } = await open({ init: () => { window.claude = { use: async (n) => { if (n === 'user') return { me: async () => ({ name: 'Marisol Vega' }) }; throw new Error('no'); } }; } }));
  await page.waitForFunction(() => document.getElementById('pref-name').value !== '', null, { timeout: 4000 }).catch(() => {});
  const sug = await page.inputValue('#pref-name'); await page.fill('#pref-name', 'Sol'); await page.click('button[type=submit]'); await page.waitForSelector('#intro-read');
  rec('onb.suggestion-edit', sug === 'Marisol' && /Welcome, Sol\./.test(await page.textContent('#main')), `simulated host name offered as "${sug}", edited to Sol`);
  await browser.close();
  // audio unavailable
  ({ browser, page, errors } = await open({ speech: false, init: () => { try { Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true }); } catch (e) {} delete window.SpeechSynthesisUtterance; } }));
  await page.click('button:text-is("Skip")'); await page.click('#intro-spoken'); await page.waitForSelector('#setup-byline'); await settle(page, 500);
  const fb = await page.textContent('#main');
  rec('onb.audio-fallback', /[Aa]udio/.test(fb) && /What name would you like on your work/.test(fb) && errors.length === 0, 'no speech engine → written steps continue; note: ' + ((fb.match(/[^.]*[Aa]udio[^.]*\./) || [''])[0]).trim());
  await browser.close();
};
T.timing = async () => {
  const t0 = Date.now(); const { browser, page, errors } = await open();
  await onboard(page, { name: 'Mari' }); const wall = Date.now() - t0;
  const w = await W(page);
  rec('time.first-result', wall < 120000 && w.pieces.length === 3, `scripted run: ${(wall / 1000).toFixed(1)} s wall clock from page load to editable personalised draft (app-recorded ${(w.onboarding.firstResultMs / 1000).toFixed(1)} s from name screen). Automated input, prepared 1600px JPEG + PNG logo, headless Chromium`);
  rec('time.identity-applied', w.pieces.every((p) => p.look.byline === 'Marigold & Rye' && p.look.colors.accent === '#C2553A' && p.look.logos.primary), 'byline, accent and logo on all three drafts');
  rec('time.names-separate', w.profile.preferredName === 'Mari' && w.brand.byline === 'Marigold & Rye' && w.brand.email === '', 'preferred name stored apart from byline/contact');
  await browser.close();
};
T.creator = async () => {
  const { browser, page, errors } = await open({ init: spy });
  await page.click('button:text-is("Skip")'); await page.click('#intro-explore'); await page.waitForSelector('#create-first');
  await page.screenshot({ path: SH + 'a-empty-desk.png' });
  rec('desk.empty', !!(await page.$('#explore-sample')), 'empty Desk offers Create my first draft and Explore the sample studio');
  // capture idea
  await page.fill('#idea-title', 'Morning light on the bench'); await page.fill('#idea-note', 'Shot at 7am'); await page.click('#idea-save'); await settle(page, 300);
  let w = await W(page); rec('idea.capture', w.ideas.length === 1 && w.ideas[0].title === 'Morning light on the bench', 'idea kept in inbox');
  await page.click('button:has-text("Make three formats")'); await page.waitForSelector('#ns-go');
  await pick(page, '#ns-photo', 'photo.jpg'); await settle(page, 400); await page.click('#ns-go'); await page.waitForSelector('.ed-canvas'); await saved(page);
  w = await W(page);
  rec('idea.three-formats', w.pieces.map((p) => p.format).sort().join() === 'cover,quote,story' && w.ideas.length === 0, `formats: ${w.pieces.map((p) => p.format)}; inbox now ${w.ideas.length}`);
  // edit one crop
  const before = w.pieces.map((p) => JSON.stringify([p.crop, p.title, p.caption]));
  await page.click('#tab-story'); await settle(page, 400);
  await page.evaluate(() => { const e = document.getElementById('f-crop-x'); e.value = String(+e.max * 0.9 + +e.min * 0.1); e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.fill('#f-title', 'Bench light, 7am'); await saved(page); w = await W(page);
  const after = w.pieces.map((p) => JSON.stringify([p.crop, p.title, p.caption]));
  const idx = (f) => w.pieces.findIndex((p) => p.format === f);
  rec('edit.independent', before[idx('story')] !== after[idx('story')] && before[idx('cover')] === after[idx('cover')] && before[idx('quote')] === after[idx('quote')], 'story crop+title changed; cover and quote byte-identical');
  await page.click('#ed-undo'); await settle(page, 300); w = await W(page);
  rec('edit.undo', w.pieces[idx('story')].title !== 'Bench light, 7am' || JSON.stringify(w.pieces[idx('story')].crop) === JSON.parse(before[idx('story')])[0], 'Undo reverts the last edit: title now "' + w.pieces[idx('story')].title + '"');
  // reset this format
  await page.evaluate(() => document.querySelectorAll('details.group').forEach((d) => (d.open = true)));
  await page.click('#f-reset').catch(() => {}); await settle(page, 300);
  const dlg = await page.$('dialog[open] .btn.primary'); if (dlg) { await dlg.click(); await settle(page, 300); }
  // schedule set from tomorrow
  const tmr = await page.evaluate(() => Folio.addDays(Folio.today(), 1));
  await page.screenshot({ path: SH + 'dbg-reset.png' }); console.log('dlg', await page.evaluate(() => [...document.querySelectorAll('dialog[open]')].map((d) => d.textContent.slice(0, 200))));
  await page.evaluate(() => document.querySelectorAll('details.group').forEach((d) => (d.open = true)));
  await page.fill('#f-date', tmr); await page.dispatchEvent('#f-date', 'change'); await page.click('#f-sched-all'); await saved(page); w = await W(page);
  rec('schedule.set', w.pieces.every((p) => p.date) && new Set(w.pieces.map((p) => p.date)).size === 3, 'set scheduled: ' + w.pieces.map((p) => p.format + ' ' + p.date).join(', '));
  // desk → finish caption
  await page.evaluate(() => Folio.go('desk')); await page.waitForSelector('#desk-action');
  const reason = (await page.textContent('#desk-reason')).trim(), act = (await page.textContent('#desk-action')).trim();
  await page.click('#desk-action'); await page.waitForSelector('#f-caption'); await settle(page, 400);
  await page.screenshot({ path: SH + 'a-finish-caption.png' });
  const focus = await page.evaluate(() => document.activeElement && document.activeElement.id);
  rec('desk.action', /caption still needed/.test(reason) && act === 'Finish caption' && focus === 'f-caption', `reason "${reason}", action "${act}", focus lands on #${focus}`);
  const fid = await page.evaluate(() => Folio.S.params.id);
  await page.keyboard.type('Seven in the morning, before anyone asks for anything.'); await saved(page);
  const act2 = (await page.textContent('#ed-action')).trim();
  // export
  await page.evaluate(() => { window.__rec = true; window.__texts = []; });
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }).catch(() => null), (async () => { await page.click('#ed-action'); await page.waitForSelector('#export-go:not([disabled])'); await page.screenshot({ path: SH + 'a-export-ready.png' }); await page.click('#export-go'); })()]);
  await page.waitForFunction(() => /Export complete/.test(document.getElementById('export-state').textContent), null, { timeout: 8000 });
  await page.screenshot({ path: SH + 'a-export-done.png' });
  w = await W(page); const fp = w.pieces.find((p) => p.id === fid);
  rec('export.flow', act2 === 'Review export' && !!dl && !!fp.exportedAt, `stage action "${act2}"; browser download "${dl && dl.suggestedFilename()}"; state: ${(await page.textContent('#export-state')).trim()}`);
  await page.click('dialog[open] button:has-text("Close")'); await settle(page, 400);
  // refresh persistence
  await saved(page); await page.reload(); await page.waitForSelector('#main h1'); await settle(page, 500); const w2 = await W(page);
  rec('persist.refresh', w2.pieces.length === 3 && w2.pieces.find((p) => p.id === fid).caption.startsWith('Seven in the morning'), 'after reload: 3 pieces, caption intact, status ' + (await page.evaluate((id) => Folio.status(Folio.W().pieces.find((p) => p.id === id)).label, fid)));
  // week: drag + move + duplicate + publish
  await page.evaluate(() => Folio.go('week')); await settle(page, 600);
  if (await page.$('#week-jump')) { await page.click('#week-jump'); await settle(page, 500); }
  const card = await page.$('.week-grid .card'); const cid = await card.getAttribute('data-id'); const from = (await W(page)).pieces.find((p) => p.id === cid);
  const target = await page.evaluate((d) => [...document.querySelectorAll('.week-grid .day')].map((x) => x.dataset.date).find((x) => x !== d && !document.querySelector(`.day[data-date="${x}"] .card`)), from.date);
  await page.dragAndDrop(`.card[data-id="${cid}"]`, `.day[data-date="${target}"]`); await saved(page); w = await W(page); const moved = w.pieces.find((p) => p.id === cid);
  rec('week.drag', moved.date === target && moved.caption === from.caption && moved.title === from.title, `dragged ${from.date} → ${moved.date}; content preserved`);
  await page.screenshot({ path: SH + 'a-week.png' });
  await page.click(`.card[data-id="${cid}"] .icon-btn`); await settle(page, 200);
  const items = await page.$$eval('[role=menu] [role=menuitem]', (a) => a.map((x) => x.textContent.trim()));
  rec('week.menu', ['Move to date', 'Duplicate', 'published'].every((k) => items.some((i) => i.includes(k))), 'piece menu: ' + items.join(' | '));
  await page.click('[role=menuitem]:has-text("Move to date")'); await page.waitForSelector('#move-date'); const d2 = await page.evaluate((t) => Folio.addDays(t, 1), target);
  await page.fill('#move-date', d2); await page.click('#move-go'); await saved(page); w = await W(page);
  rec('week.move-to-date', w.pieces.find((p) => p.id === cid).date === d2, 'Move to date → ' + d2);
  if (await page.$('#week-jump')) await page.click('#week-jump');
  await settle(page, 300);
  await page.evaluate((id) => { const b = document.querySelector(`.card[data-id="${id}"] .icon-btn`); if (b) b.click(); }, cid); await settle(page, 200);
  await page.click('[role=menuitem]:has-text("Duplicate")'); await saved(page); w = await W(page);
  rec('week.duplicate', w.pieces.length === 4, 'pieces after duplicate: ' + w.pieces.length);
  await page.evaluate((id) => { const b = document.querySelector(`.card[data-id="${id}"] .icon-btn`); if (b) b.click(); }, fid); await settle(page, 200);
  const pub = await page.$('[role=menuitem]:has-text("published")');
  if (pub) { await pub.click(); await saved(page); }
  w = await W(page); const st = await page.evaluate(() => Folio.W().pieces.map((p) => Folio.status(p).key));
  rec('week.states', !!w.pieces.find((p) => p.id === fid).publishedAt && new Set(st).size >= 2, 'statuses now: ' + st.join(', '));
  // desk follows the move
  await page.evaluate(() => Folio.go('desk')); await settle(page, 500);
  rec('desk.after-move', !!(await page.$('#desk-reason')), 'Desk now features: ' + (await page.textContent('#desk-reason')).trim());
  rec('creator.errors', errors.length === 0, 'script errors: ' + JSON.stringify(errors));
  await browser.close();
};
T.business = async () => {
  const { browser, page, errors } = await open({ init: spy });
  await onboard(page, { name: 'Dana', byline: 'Northfield Bookkeeping', project: 3, title: 'Year-end books, done in a week', logo: 'logo-wide-dark.png', hex: '#1F5D4C', pantone: 'PANTONE 3435 C' });
  await page.evaluate(() => Folio.go('brand')); await page.waitForSelector('#b-email');
  await page.fill('#b-email', 'dana.private@northfield.example'); await page.fill('#b-phone', '+1 555 010 0199'); await page.fill('#b-web', 'northfield.example');
  await page.fill('#b-biz', 'Northfield keeps the books for studios of one to ten people. Fixed monthly fee, no surprises.');
  await page.check('#b-show-web'); await saved(page);
  if (await page.$('#kit-update')) { await page.click('#kit-update'); await page.waitForSelector('#upd-go'); await page.screenshot({ path: SH + 'a-kit-update.png' }); await page.click('#upd-go'); await saved(page); }
  let w = await W(page);
  rec('biz.private-default', w.brand.show.email === false && w.brand.show.phone === false, 'email and phone unticked by default');
  rec('biz.kit-update', w.pieces.every((p) => p.look.website === 'northfield.example' && p.look.show.website), 'Update selected drafts applied website to drafts');
  const cover = w.pieces.find((p) => p.format === 'cover');
  await page.evaluate((id) => Folio.go('edit', { id }), cover.id); await page.waitForSelector('#f-insert'); await settle(page, 400);
  await page.selectOption('#f-insert', 'businessIntro'); await saved(page);
  await page.evaluate(() => document.querySelectorAll('details.group').forEach((d) => (d.open = true))); await page.check('#f-show-date'); await saved(page); w = await W(page); const c2 = w.pieces.find((p) => p.id === cover.id);
  rec('biz.insert-intro', c2.caption.includes('Northfield keeps the books'), 'business introduction inserted into caption');
  await page.evaluate(() => { window.__rec = true; window.__texts = []; });
  await page.click('#f-export'); await page.waitForSelector('#export-go:not([disabled])');
  const facts = (await page.textContent('dialog[open] .facts')).replace(/\s+/g, ' ');
  await page.click('#export-go'); await page.waitForFunction(() => /Export complete/.test(document.getElementById('export-state').textContent));
  const texts = (await page.evaluate(() => window.__texts)).join(' ¦ ');
  const name = await blobTo(page, 'lastExport', OUT + 'exports/business-cover.png');
  rec('biz.export-private', !/dana\.private|555 010/.test(texts) && /Northfield Bookkeeping/.test(texts) && /northfield\.example/.test(texts), `text drawn on export contains byline+website, no email/phone. Dialog: ${facts}`);
  rec('biz.dated', /\d{4}-\d{2}-\d{2}/.test(name) && /\b\d{1,2} \w+/.test(texts), `file ${name} (${pngSize(OUT + 'exports/business-cover.png')}); date drawn on piece`);
  rec('biz.errors', errors.length === 0, 'script errors: ' + JSON.stringify(errors));
  await browser.close();
};
T.stress = async () => {
  const LONG = 'The Northumberland & Borders Independent Ceramics and Tableware Cooperative Studio';
  let { browser, page, errors } = await open();
  await onboard(page, { name: 'Mari', byline: LONG, logo: 'logo-white.png', hex: '#F6E7A1', pantone: '' });
  await page.screenshot({ path: SH + 'a-stress-cover.png' });
  const advice = await page.textContent('.ed-panel');
  rec('stress.white-logo-advice', /hard to see/.test(await page.textContent('#main')), 'white logo flagged with previewable fix');
  await page.evaluate(() => Folio.go('brand')); await page.click('#btab-logos'); await settle(page, 400);
  await pick(page, '#logo-alternate', 'logo-wide-dark.png'); await settle(page, 600);
  await pick(page, '#logo-icon', 'logo.svg'); await settle(page, 600);
  await page.screenshot({ path: SH + 'a-stress-logos.png' });
  await page.click('#btab-colors'); await settle(page, 300);
  await page.click('#c-add-pantone'); await settle(page, 300);
  let w = await W(page); const nid = w.brand.colors[w.brand.colors.length - 1].id;
  await page.fill(`#c-${nid}-pan`, 'PANTONE 186 C'); await page.fill(`#c-${nid}-name`, 'Signal red'); await saved(page);
  await page.check('#b-personal'); await saved(page); await settle(page, 300);
  await page.screenshot({ path: SH + 'a-stress-colors.png' });
  const contrast = await page.evaluate(() => { const b = document.querySelector('.btn.primary') || document.querySelector('#brand-sheet'); const cs = getComputedStyle(document.documentElement); const R = FolioRender; return { action: cs.getPropertyValue('--action').trim(), on: cs.getPropertyValue('--on-action').trim(), ink: cs.getPropertyValue('--action-ink').trim(), cBtn: R.contrast(cs.getPropertyValue('--action').trim(), cs.getPropertyValue('--on-action').trim()), cInk: R.contrast(cs.getPropertyValue('--action-ink').trim(), '#F7F4EE') }; });
  rec('stress.pale-workspace', contrast.cBtn >= 4.5 && contrast.cInk >= 4.5, `Personalize my workspace with #F6E7A1: button ${contrast.action} on ${contrast.on} = ${contrast.cBtn.toFixed(1)}:1; link ink ${contrast.ink} on ivory = ${contrast.cInk.toFixed(1)}:1`);
  w = await W(page); const sw = w.brand.colors.find((c) => c.id === nid);
  rec('stress.pantone-only', sw.pantone === 'PANTONE 186 C' && !sw.hex && !!(await page.$(`#c-${nid}-add`)), `saved pantone "${sw.pantone}", hex "${sw.hex}", Add screen color offered`);
  const svgSafe = await page.evaluate(async () => { const a = await Folio.Assets.get(Folio.W().brand.logos.icon); return a ? JSON.parse(JSON.stringify(Object.assign({}, a, { blobType: a.blob && a.blob.type, url: undefined, img: undefined, blob: undefined }))) : null; });
  rec('stress.svg', !!svgSafe && /png/.test(JSON.stringify(svgSafe)), 'SVG with script/onload/external refs stored as rasterised ' + JSON.stringify(svgSafe));
  const snap = (x) => JSON.stringify({ b: x.brand.byline, s: x.brand.studioName, colors: x.brand.colors.map((c) => [c.name, c.hex || '', c.pantone, c.role]), logos: Object.keys(x.brand.logos).map((k) => !!x.brand.logos[k]), personal: x.brand.personalize, n: x.pieces.length, look: x.pieces.map((p) => [p.look.byline, p.look.colors.accent]) });
  const a0 = snap(w);
  await page.reload(); await page.waitForSelector('#main h1'); await settle(page, 500);
  rec('stress.refresh', snap(await W(page)) === a0, 'identical brand + pieces after refresh');
  // brand sheet
  await page.evaluate(() => Folio.go('brand')); await page.waitForSelector('#brand-sheet'); await page.click('#brand-sheet'); await page.waitForFunction(() => !!Folio.lastSheet, null, { timeout: 8000 });
  await blobTo(page, 'lastSheet', SH + 'stress-sheet.png');
  // backup
  await page.evaluate(() => Folio.go('help')); await page.waitForSelector('#backup'); await page.screenshot({ path: SH + 'a-help.png', fullPage: true });
  await page.click('#backup'); await page.waitForFunction(() => !!Folio.lastBackup, null, { timeout: 8000 });
  await blobTo(page, 'lastBackup', FX + 'stress-backup.json');
  const bk = JSON.parse(fs.readFileSync(FX + 'stress-backup.json', 'utf8'));
  rec('backup.contents', bk.format === 'folio-backup' && bk.assets.length >= 4 && bk.assets.every((a) => /^data:/.test(a.data)) && JSON.stringify(bk).includes('PANTONE 186 C'), `backup ${(fs.statSync(FX + 'stress-backup.json').size / 1024).toFixed(0)} KB, ${bk.assets.length} media files embedded, Pantone reference present`);
  await browser.close();
  // restore in a fresh workspace
  ({ browser, page, errors } = await open());
  await page.click('button:text-is("Skip")'); await page.click('#intro-explore'); await page.waitForSelector('#create-first');
  await page.evaluate(() => Folio.go('help')); await page.waitForSelector('#restore');
  // invalid imports first
  for (const f of ['bad-backup.json', 'wrong.json', 'not-image.png']) {
    const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click('#restore')]); await fc.setFiles(FX + f); await settle(page, 600);
    const msg = await page.evaluate(() => (document.querySelector('dialog[open]') || document.querySelector('.toast') || {}).textContent || '');
    const go = await page.$('#restore-go'); rec('import.invalid.' + f, !go && msg.length > 0, 'rejected: ' + msg.replace(/\s+/g, ' ').slice(0, 140));
    const c = await page.$('dialog[open] button'); if (c) await c.click(); await settle(page, 200);
  }
  { const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click('#restore')]); await fc.setFiles(FX + 'stress-backup.json'); }
  await page.waitForSelector('#restore-go'); await page.screenshot({ path: SH + 'a-restore-preview.png' });
  const prev = (await page.textContent('dialog[open]')).replace(/\s+/g, ' ');
  rec('import.preview', /#restore-in|/.test('') && !!(await page.$('#restore-in')) && !!(await page.$('#restore-out')), 'preview before overwrite: ' + prev.slice(0, 200));
  await page.click('#restore-go'); await settle(page, 1500); await page.waitForSelector('#main h1');
  rec('restore.fresh', snap(await W(page)) === a0, 'fresh workspace equals original after restore (long name, pale accent, Pantone-only swatch, 3 logos, personalise flag)');
  const imgs = await page.evaluate(async () => { const w = Folio.W(); const ids = [...Object.values(w.brand.logos), ...w.pieces.map((p) => p.photo)].filter(Boolean); const r = await Promise.all(ids.map((i) => Folio.Assets.get(i))); return r.filter(Boolean).length + '/' + ids.length; });
  rec('restore.media', imgs.split('/')[0] === imgs.split('/')[1], 'media readable after restore: ' + imgs);
  await page.reload(); await page.waitForSelector('#main h1'); await settle(page, 400);
  rec('restore.persists', snap(await W(page)) === a0, 'restored workspace survives refresh');
  await page.evaluate(() => Folio.go('desk')); await settle(page, 800); await page.screenshot({ path: SH + 'a-stress-desk.png' });
  await page.setViewportSize({ width: 360, height: 740 }); await settle(page, 600); await page.screenshot({ path: SH + 'a-stress-desk-360.png' });
  rec('stress.long-name-360', (await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, 'no horizontal overflow at 360 px with the long name');
  rec('stress.errors', errors.length === 0, 'script errors: ' + JSON.stringify(errors));
  await browser.close();
};
T.recovery = async () => {
  const { browser, page, errors } = await open();
  await onboard(page, { name: 'Mari' });
  await page.fill('#f-title', 'Saved title'); await saved(page);
  await page.evaluate(() => (FolioStore.failNext = true));
  await page.fill('#f-title', 'Title during a failed save'); await page.waitForFunction(() => !/Saving|^Saved/.test(document.getElementById('save-status').textContent.trim()), null, { timeout: 4000 }).catch(() => {});
  const chip = (await page.textContent('#save-status')).trim(); await page.screenshot({ path: SH + 'a-failed-save.png' });
  const stored = await page.evaluate(async () => (await FolioStore.getKV('workspace')).pieces.map((p) => p.title));
  rec('save.failed', /not saved|failed|Retry/i.test(chip) && stored.includes('Saved title') && !stored.includes('Title during a failed save'), `chip reads "${chip}"; stored copy still holds the last valid title`);
  await page.click('#save-status'); await saved(page).catch(() => {});
  const chip2 = (await page.textContent('#save-status')).trim(); const stored2 = await page.evaluate(async () => (await FolioStore.getKV('workspace')).pieces.map((p) => p.title));
  rec('save.retry', /Saved/.test(chip2) && stored2.includes('Title during a failed save'), `after retry chip reads "${chip2}"; edit now stored`);
  // sample separation
  const mine0 = JSON.stringify(await W(page));
  await page.evaluate(() => Folio.go('help')); await page.click('#help-sample'); await settle(page, 800);
  const banner = (await page.textContent('#banner')).replace(/\s+/g, ' ').trim(); await page.screenshot({ path: SH + 'a-sample-desk.png' });
  await page.click('#desk-action').catch(() => {}); await page.waitForSelector('.ed-canvas'); await settle(page, 400);
  await page.fill('#f-title', 'Edited in the sample'); await settle(page, 700);
  await page.screenshot({ path: SH + 'a-sample-editor.png' });
  const stored3 = JSON.stringify(await page.evaluate(() => FolioStore.getKV('workspace')));
  rec('sample.labelled', /[Ss]ample/.test(banner) && /Exit sample/.test(banner), 'banner: ' + banner.slice(0, 120));
  rec('sample.isolated', !stored3.includes('Edited in the sample') && !stored3.includes('Halden'), 'sample edits and identity never written to buyer storage');
  await page.click('#use-layout'); await page.waitForSelector('.ed-canvas'); await settle(page, 800);
  const w = await W(page); const n = w.pieces[w.pieces.length - 1];
  rec('sample.use-layout', w.pieces.length === 4 && n.look.byline === 'Marigold & Rye' && !JSON.stringify(n).includes('Halden') && n.title === '' && !n.photo, 'layout copied with buyer identity; no sample words/photo/identity');
  rec('sample.exit', !(await page.evaluate(() => Folio.S.mode === 'sample')), 'back in own studio');
  rec('recovery.errors', errors.length === 0, 'script errors: ' + JSON.stringify(errors));
  await browser.close();
};
(async () => {
  const only = process.argv.slice(2);
  for (const k of Object.keys(T)) { if (only.length && !only.includes(k)) continue; try { await T[k](); } catch (e) { rec(k + '.CRASH', false, e.message.split('\n')[0]); } }
  fs.writeFileSync(__dirname + '/audit-' + (only.join('-') || 'all') + '.json', JSON.stringify(R, null, 1));
  console.log(`\n${R.filter((r) => r.ok).length}/${R.length} passed`);
  process.exit(0);
})();
