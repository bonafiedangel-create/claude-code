/* Card styles: editorial cover, step-by-step carousel, product board, post card. Run: node tools/audit/cards.js */
const { open, pick, settle, SH, FX } = require('./lib');
let bad = 0; const rec = (id, ok, note) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + id + ' — ' + note); };
const fake = () => {
  window.__calls = []; window.__mode = 'ok';
  const fn = async () => ({}); fn.limits = async () => ({});
  fn.json = (input, o) => new Promise((res, rej) => { window.__calls.push(input); o.signal.addEventListener('abort', () => rej({ code: 'cancelled' }));
    setTimeout(() => (window.__mode === 'ok' ? res({ slides: [1, 2, 3, 4].map((i) => ({ title: `Point ${i} <img src=x onerror=window.__xss=1>`, body: 'One plain sentence about it.' })) }) : rej({ code: window.__mode })), window.__mode === 'slow' ? 4000 : 50); });
  window.__saved = []; window.claude = { use: async (k) => (k === 'sample' ? fn : k === 'downloads' ? { save: async (f) => { if (window.__stopAt === window.__saved.length) { window.__stopAt = -1; throw { code: 'declined' }; } window.__saved.push(f.filename); } } : null) };
};
const start = async (o) => { const r = await open(o); await r.page.click('button:text-is("Skip")'); await r.page.click('#intro-explore'); await r.page.waitForSelector('#create-first');
  await r.page.evaluate(() => Object.assign(Folio.S.mine.brand, { byline: 'Mari Hodge', handles: '@mari', website: 'example.com', email: 'private@example.com', phone: '555-0199' })); return r; };
const make = async (p, style, title) => { await p.evaluate(() => Folio.newSetDialog({})); await p.fill('#ns-title', title); await pick(p, '#ns-photo', 'photo.jpg'); await settle(p, 500); await p.click('#ns-style-' + style); };
const piece = (p) => p.evaluate(() => JSON.parse(JSON.stringify(Folio.S.mine.pieces.find((x) => x.id === Folio.S.params.id))));
const shot = (p, name, slide) => p.evaluate(async ([id, s]) => { const c = document.createElement('canvas'); await Folio.paint(c, Folio.S.mine.pieces.find((x) => x.id === (id || Folio.S.params.id)), { scale: 1, slide: s || 0 }); return [c.width, c.height, c.toDataURL('image/png')]; }, [null, slide]).then(([w, h, d]) => { require('fs').writeFileSync(SH + name + '.png', Buffer.from(d.split(',')[1], 'base64')); return w + 'x' + h; });

const guide = async () => {
  const { browser, page, errors } = await start({ init: fake });
  await make(page, 'guide', 'How I plan a calm week'); await page.screenshot({ path: SH + 'cards-dialog.png' });
  rec('cards.picker', await page.locator('.style-opt').count() === 5, 'five styles, previewed on the chosen photo and title');
  await page.click('#ns-go'); await page.waitForSelector('#slides');
  let p = await piece(page); rec('cards.guide', p.layout === 'guide' && p.slides.length === 3, 'opens as a cover with three blank slides');
  const draws = await page.evaluate(async () => { const o = CanvasRenderingContext2D.prototype.fillText, t = []; CanvasRenderingContext2D.prototype.fillText = function (x) { t.push(x); return o.apply(this, arguments); }; const c = document.createElement('canvas'); const q = Folio.S.mine.pieces; for (const x of q) for (let i = 0; i <= x.slides.length; i++) await Folio.paint(c, x, { slide: i }); CanvasRenderingContext2D.prototype.fillText = o; return t.join('|'); });
  rec('cards.private', !/private@|555-0199/.test(draws) && /Mari Hodge/.test(draws), 'email and phone are not drawn on any card or slide');
  await page.click('#slide-draft'); await page.waitForFunction(() => Folio.S.mine.pieces.some((x) => x.slides.length === 4)); await settle(page);
  p = await piece(page); const c = await page.evaluate(() => window.__calls);
  rec('cards.draft', p.slides.length === 4 && p.slides[0].title.startsWith('Point 1') && !(await page.evaluate(() => window.__xss)), 'Claude draft replaces blank slides, as plain text');
  rec('cards.draft-private', c.length === 1 && !/private@|555-0199/.test(c[0]) && /calm week/.test(c[0]), 'one request, with the title and no contact details');
  await page.keyboard.press('Control+z'); await settle(page); p = await piece(page); rec('cards.draft-undo', p.slides.length === 3 && !p.slides[0].title, 'undo brings the blank slides back');
  await page.evaluate(() => (window.__mode = 'rate_limited')); await page.click('#slide-draft'); await settle(page, 300); rec('cards.draft-fail', /short rest/.test(await page.textContent('#draft-state')) && (await piece(page)).slides.length === 3, 'a failed draft changes nothing');
  await page.evaluate(() => (window.__mode = 'slow')); await page.click('#slide-draft'); await settle(page, 150); await page.click('#slide-draft'); await settle(page, 200); rec('cards.draft-stop', /Stopped/.test(await page.textContent('#draft-state')), 'Stop works');
  const S = [['Pick one thing', 'Write down the single piece of work that would make the week feel done. Everything else can wait its turn.'], ['Give it a morning', 'Put it in the calendar before anything else, when the house is quiet and the coffee is still warm.'], ['Leave space', 'Keep one afternoon empty. It fills itself, and you will be glad of it.']];
  for (let i = 0; i < 3; i++) { await page.locator('.slide-strip .slide-btn').nth(i + 1).click(); await page.fill('#f-slide-title', S[i][0]); await page.fill('#f-slide-body', S[i][1]); }
  await pick(page, '#f-photo', 'photo.jpg'); await settle(page, 500);
  p = await piece(page); rec('cards.slide-photo', !!p.slides[2].photo && p.photo !== p.slides[2].photo, 'a slide has its own photo; the cover keeps its own');
  await page.click('button:text-is("Move earlier")'); await settle(page); p = await piece(page); rec('cards.reorder', p.slides[1].title === 'Leave space', 'slides can be reordered');
  await page.screenshot({ path: SH + 'cards-slide-editor.png' });
  await page.click('#slide-del'); await settle(page); rec('cards.remove', (await piece(page)).slides.length === 2, 'slide removed'); await page.click('.toast button:text-is("Undo")'); await settle(page); rec('cards.remove-undo', (await piece(page)).slides.length === 3, 'and restored with Undo');
  await page.locator('.slide-strip .slide-btn').first().click(); await settle(page); await page.screenshot({ path: SH + 'cards-guide-editor.png' });
  rec('cards.size', await shot(page, 'card-guide-1') === '1080x1350' && await shot(page, 'card-guide-2', 1) === '1080x1350', '1080 × 1350 each'); await shot(page, 'card-guide-3', 2);
  await page.evaluate(() => (window.__stopAt = 2));
  await page.click('#f-export'); await page.waitForSelector('#export-go:not([disabled])'); await page.screenshot({ path: SH + 'cards-export.png' }); await page.click('#export-go'); await settle(page, 300); rec('cards.export-stop', /Saved 2 of 4/.test(await page.textContent('#export-state')), await page.textContent('#export-state')); await page.click('#export-go'); await page.waitForFunction(() => /complete/.test(document.querySelector('#export-state').textContent)); await settle(page, 400);
  const files = await page.evaluate(() => window.__saved); rec('cards.export', files.length === 4 && /_01\.png$/.test(files[0]) && /_04\.png$/.test(files[3]), files.join(', ')); await page.keyboard.press('Escape');
  const canon = (v) => (Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v), a0 = (await page.evaluate(() => Folio.S.mine.pieces)).map(canon), before = JSON.stringify(a0); await settle(page, 700); await page.reload(); await page.waitForSelector('#main h1'); const a1 = (await page.evaluate(() => Folio.S.mine.pieces)).map(canon), diff = a0.flatMap((x, i) => Object.keys(x).filter((k) => JSON.stringify(x[k]) !== JSON.stringify(a1[i][k])).map((k) => `${x.format}.${k}: ${JSON.stringify(x[k])} → ${JSON.stringify(a1[i][k])}`.slice(0, 200))); rec('cards.refresh', JSON.stringify(a1) === before, diff.join(' ; ') || 'every value identical after refresh');
  const text = await page.evaluate(async () => (await Folio.buildBackup()).text()), two = await open();
  rec('cards.backup', await two.page.evaluate(async (x) => { const b = await Folio.readBackup(new File([x], 'b.json')); await Folio.applyBackup(b); const q = Folio.S.mine.pieces.find((y) => y.slides.length); return b.missing === 0 && q.layout === 'guide' && !!(await Folio.Assets.get(q.slides[1].photo)); }, text), 'slides and their photos restored in a fresh studio'); await two.browser.close();
  rec('cards.guide-errors', !errors.length, errors.join(' | ') || 'no console errors'); await browser.close();
};
const others = async () => {
  const { browser, page, errors } = await start({});
  await make(page, 'editorial', 'Slow morning favorites'); await page.click('#ns-go'); await page.waitForSelector('#f-sub'); await page.fill('#f-sub', 'the small things I reach for before the day begins'); await page.fill('#f-kicker', 'The edit'); await settle(page);
  rec('cards.editorial', await shot(page, 'card-editorial') === '1080x1350', 'editorial cover drawn'); await page.click('#tab-story'); await settle(page); await shot(page, 'card-editorial-story'); rec('cards.editorial-story', (await piece(page)).layout === 'editorial', 'its story follows the style');
  await page.click('.slide-btn, #tab-cover'); await settle(page);
  await make(page, 'board', 'desk favorites'); await page.click('#ns-go'); await page.waitForSelector('#items'); await page.fill('#f-sub', 'worth keeping within reach');
  // stand-in products: shapes on white
  const px = await page.evaluate(() => { const out = []; for (let i = 0; i < 7; i++) { const c = document.createElement('canvas'); c.width = [600, 400, 700][i % 3]; c.height = [600, 800, 420][i % 3]; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = ['#7A3B2A', '#2F4A3A', '#B08A4A', '#1B1A17', '#8A2F3A', '#5A6B7A', '#C9B79A'][i]; x.beginPath(); x.ellipse(c.width / 2, c.height / 2, c.width * 0.42, c.height * 0.42, 0, 0, 7); x.fill(); out.push(c.toDataURL('image/jpeg').split(',')[1]); } return out; });
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click('#f-photo')]); await fc.setFiles(px.map((b, i) => ({ name: `p${i}.jpg`, mimeType: 'image/jpeg', buffer: Buffer.from(b, 'base64') }))); await page.waitForFunction(() => document.querySelectorAll('#items li').length === 8); await settle(page);
  rec('cards.board', (await piece(page)).items.length === 8 && await page.isDisabled('#f-photo'), 'eight items, then full'); await shot(page, 'card-board'); await page.screenshot({ path: SH + 'cards-board-editor.png' });
  await make(page, 'post', 'Choosing the slower road this year. The view is better.'); await page.click('#ns-go'); await page.waitForSelector('#f-quote');
  let p = await piece(page); rec('cards.post', p.layout === 'post' && /slower road/.test(p.quote) && !p.photo, 'opens on the post card with the words in place and no subject photo as the portrait'); await shot(page, 'card-post-plain');
  await pick(page, '#f-photo', 'photo.jpg'); await settle(page, 400); await page.evaluate(() => { Folio.S.mine.pieces.find((x) => x.id === Folio.S.params.id).look.show.handles = true; Folio.Save.touch(); }); await shot(page, 'card-post');
  const face = (await piece(page)).photo; await make(page, 'post', 'Second thought'); await page.click('#ns-go'); await settle(page, 400); rec('cards.post-portrait', (await piece(page)).photo === face, 'the portrait is remembered');
  const long = await page.evaluate(async () => { const base = { title: 'An unusually long headline that keeps going well past the point where a sensible person would have stopped writing it', quote: 'word '.repeat(110), sub: 'a fairly long supporting line that also keeps going for a while longer', kicker: 'A long label for the corner here' }; const out = []; const o = CanvasRenderingContext2D.prototype.fillText; let over = 0;
    CanvasRenderingContext2D.prototype.fillText = function (t, x, y) { const w = this.measureText(t).width, W = this.canvas.width, l = this.textAlign === 'center' ? x - w / 2 : x; if (l < 20 || l + w > W - 20 || y > this.canvas.height) over++; return o.apply(this, arguments); };
    for (const [f, k] of [['cover', 'editorial'], ['cover', 'guide'], ['cover', 'board'], ['story', 'editorial'], ['quote', 'post']]) { const q = Folio.newPiece(f, Object.assign({}, base)); Folio.setLayout(q, k); q.look.byline = 'The Extraordinarily Long Studio Name of Hodge, Hodge and Daughters Incorporated Ltd'; q.look.show.website = q.look.show.handles = true; q.slides.forEach((s) => { s.title = base.title; s.body = base.quote; }); over = 0; for (let i = 0; i <= q.slides.length; i++) await Folio.paint(document.createElement('canvas'), q, { slide: i }); out.push(f + ' ' + k + ' ' + over); } CanvasRenderingContext2D.prototype.fillText = o; return out; });
  rec('cards.long', long.every((x) => / 0$/.test(x)), long.join(', ')); rec('cards.other-errors', !errors.length, errors.join(' | ') || 'no console errors'); await browser.close();
};
const phone = async () => {
  for (const w of [360, 390]) { const { browser, page, errors } = await start({ ctx: { viewport: { width: w, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } });
    await make(page, 'guide', 'Three quiet habits'); await page.screenshot({ path: SH + `cards-dialog-${w}.png` }); await page.click('#ns-go'); await page.waitForSelector('#slides'); await page.locator('.slide-strip .slide-btn').nth(1).click(); await settle(page, 400);
    const r = await page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, [...document.querySelectorAll('.slide-btn, #main .btn')].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 40).length]); rec('cards.fits-' + w, r[0] <= 0 && !r[1] && !errors.length, r + ' ' + errors.join('|')); await page.screenshot({ path: SH + `cards-${w}.png` }); await browser.close(); }
};
const plain = async () => { // outside Claude: ordinary browser downloads, and the sample studio still opens
  const { browser, page, errors } = await start({}); await make(page, 'guide', 'Downloads'); await page.click('#ns-go'); await page.waitForSelector('#slides'); const files = []; page.on('download', (d) => files.push(d.suggestedFilename()));
  await page.click('#f-export'); await page.waitForSelector('#export-go:not([disabled])'); await page.click('#export-go'); await settle(page, 2500); rec('cards.export-browser', files.length === 4, files.length + ' files downloaded'); await page.keyboard.press('Escape');
  await page.evaluate(() => Folio.go('help')); await page.click('#help-sample'); await settle(page, 900); await page.click('#desk-action'); await settle(page, 700); rec('cards.sample', await page.locator('.ed-canvas').count() === 1 && !errors.length, 'sample studio pieces open in the editor ' + errors.join('|')); await browser.close();
};
Promise.all([guide(), others(), phone(), plain()]).then(() => process.exit(bad ? 1 : 0)).catch((e) => { console.log('CRASH', e.message.split('\n').slice(0, 5).join(' ')); process.exit(1); });
