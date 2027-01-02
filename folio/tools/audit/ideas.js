/* Ideas page checks, with a stand-in for Claude. Run: node tools/audit/ideas.js */
const { open, settle, SH, FX } = require('./lib');
let bad = 0; const rec = (id, ok, note) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + id + ' — ' + note); };
const fake = () => {
  window.__calls = []; window.__mode = 'ok'; window.__delay = 50;
  const ideas = (n) => [1, 2, 3, 4, 5].map((i) => ({ title: `Idea ${n}.${i} <img src=x onerror=window.__xss=1>`, angle: 'One plain sentence.', photo: 'Cup on a sill' }));
  const fn = async () => ({ text: '' });
  fn.limits = async () => ({ maxPromptBytes: 262144, images: { maxCount: 3, maxInputBytes: 2e7, mediaTypes: ['image/jpeg'] }, webSearch: true });
  fn.json = (input, o) => new Promise((res, rej) => {
    const n = window.__calls.push({ input, images: o.images ? o.images.length : 0, types: (o.images || []).map((b) => b.type), web: !!o.webSearch });
    o.signal.addEventListener('abort', () => rej({ code: 'cancelled' }));
    setTimeout(() => {
      if (window.__mode !== 'ok') return rej({ code: window.__mode });
      if (o.webSearch) return res([{ n: 1, seen: 'A quiet ceramics shop in soft daylight.' }, { n: 2, seen: '' }]);
      if (o.onText) o.onText({ text: '{', delta: '{' });
      res({ taste: 'You like soft daylight and quiet objects.', ideas: ideas(n) });
    }, window.__delay);
  });
  window.claude = { use: async (k) => (k === 'sample' ? fn : null) };
};
const start = async (o) => { const r = await open(o); await r.page.click('button:text-is("Skip")'); await r.page.click('#intro-explore'); await r.page.waitForSelector('#desk-ideas'); return r; };
const calls = (p) => p.evaluate(() => window.__calls);
const taste = (p) => p.evaluate(() => JSON.parse(JSON.stringify(Folio.S.mine.taste)));
const ask = async (p) => { await p.click('#ideas-go'); await p.waitForSelector('#ideas-stop', { state: 'hidden' }); await settle(p, 100); };
const addPhotos = async (p, files) => { const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('#like-photos')]); await fc.setFiles(files.map((f) => FX + f)); await settle(p, 900); };
const withClaude = async () => {
  const { browser, page, errors } = await start({ init: fake, ctx: { deviceScaleFactor: 2 } });
  await page.evaluate(() => { const b = Folio.S.mine.brand; b.email = 'private@example.com'; b.phone = '555-0199'; b.voice.tone = 'Warm and dry'; });
  await page.screenshot({ path: SH + 'ideas-desk.png' });
  await page.click('#desk-ideas'); await page.waitForSelector('#ideas-go'); await page.screenshot({ path: SH + 'ideas-empty.png' });
  rec('ideas.waits', (await calls(page)).length === 0, 'Claude is not asked until the button is pressed');
  await ask(page); rec('ideas.needs-input', (await calls(page)).length === 0 && /first/.test(await page.textContent('.idea-status')), 'with nothing to go on, asks for a photo, link or line');
  await page.fill('#taste-about', 'Hand-thrown cups for slow mornings');
  await addPhotos(page, ['photo.jpg', 'photo.jpg', 'photo.jpg', 'photo.jpg']);
  await page.fill('#likes .like:first-child input', 'the soft light');
  for (const [u, ok] of [['not a link', 0], ['javascript:alert(1)', 0], ['www.example.com/shop?utm_source=x&id=7#top', 1], ['https://www.instagram.com/p/abc/?igsh=zzz', 1]]) { await page.fill('#like-url', u); await page.click('#like-add'); if (!ok) rec('ideas.bad-link', /web address/.test(await page.textContent('.sparks-side .field-error')), `"${u}" refused`); }
  let t = await taste(page); const urls = t.likes.filter((l) => l.kind === 'link').map((l) => l.url);
  rec('ideas.links-clean', urls[0] === 'https://www.instagram.com/p/abc/' && urls[1] === 'https://www.example.com/shop?id=7', urls.join(' , '));
  await ask(page); let c = await calls(page);
  rec('ideas.two-calls', c.length === 2 && c[0].web && !c[1].web, 'one link lookup, one request for ideas');
  rec('ideas.lookup-private', !/cups|soft light|Warm/.test(c[0].input), 'the web lookup carries the links and nothing else about the buyer');
  rec('ideas.photos-sent', c[1].images === 3 && c[1].types.every((x) => x === 'image/jpeg') && /newest 3 photos/.test(await page.textContent('.idea-status')), 'sends up to the limit and says so');
  rec('ideas.prompt', /Hand-thrown cups/.test(c[1].input) && /soft light/.test(c[1].input) && /soft daylight/.test(c[1].input) && /Warm and dry/.test(c[1].input), 'about, reasons, link findings and tone are used');
  rec('ideas.contact-private', !/private@example|555-0199/.test(JSON.stringify(c)), 'email and phone are not sent');
  rec('ideas.unseen-link', /could not see this page/.test(await page.textContent('#likes')), 'says so when a link gave nothing');
  rec('ideas.shown', await page.locator('.spark').count() === 5 && !(await page.evaluate(() => window.__xss)) && await page.locator('.spark img').count() === 0, 'five ideas, drawn as text only');
  await page.evaluate(() => { Folio.S.mine.taste.ideas.forEach((i, k) => { i.title = ['The cup that waits for you', 'Morning, before the messages', 'Five glazes, one window', 'What the kiln decided', 'A shelf worth slowing down for'][k]; i.angle = 'Show the piece in first light and say what it is for, in one sentence.'; i.photo = 'One cup on a sill, steam rising'; }); Folio.refresh(); });
  await settle(page, 400); await page.screenshot({ path: SH + 'ideas-full.png', fullPage: true });
  await ask(page); c = await calls(page); rec('ideas.cheap-repeat', c.length === 3 && c[2].images === 0 && /soft daylight and quiet/.test(c[2].input), 'nothing new: no lookup, no photos re-sent, the learned note is used');
  await page.locator('.spark').nth(0).locator('button:text-is("Not for me")').click(); await page.locator('.spark').nth(0).locator('button:text-is("Save to inbox")').click();
  t = await taste(page); rec('ideas.learns', t.skipped.length === 1 && t.kept.length === 1 && await page.evaluate(() => Folio.S.mine.ideas.length) === 1, 'choices are remembered and the saved idea is in the inbox');
  await page.fill('#taste-note', 'I prefer bold color.'); await ask(page); c = await calls(page);
  rec('ideas.correction', /corrected this themselves/.test(c[3].input) && /I prefer bold color/.test(c[3].input) && (await taste(page)).note === 'I prefer bold color.' && /turned down: Idea 3\.1/.test(c[3].input), 'the correction leads and the turned-down idea is passed on');
  const before = await taste(page);
  for (const m of ['rate_limited', 'refused', 'upstream_error', 'invalid_json']) { await page.evaluate((x) => (window.__mode = x), m); await ask(page); rec('ideas.fail-' + m, (await page.textContent('.idea-status')).length > 20 && JSON.stringify((await taste(page)).ideas) === JSON.stringify(before.ideas), await page.textContent('.idea-status')); }
  await page.evaluate(() => { window.__mode = 'ok'; window.__delay = 5000; }); await page.click('#ideas-go'); await settle(page, 200); await page.click('#ideas-stop'); await settle(page, 200);
  rec('ideas.stop', await page.isEnabled('#ideas-go') && await page.textContent('.idea-status') === '', 'Stop ends it quietly');
  await page.evaluate(() => (window.__delay = 50)); await settle(page, 700); await page.reload(); await page.waitForSelector('#main h1');
  rec('ideas.refresh', JSON.stringify(await taste(page)) === JSON.stringify(before), 'identical after refresh');
  const text = await page.evaluate(async () => (await Folio.buildBackup()).text()); const two = await open();
  const back = await two.page.evaluate(async (x) => { await Folio.applyBackup(await Folio.readBackup(new File([x], 'b.json'))); const q = Folio.S.mine.taste; return [q.likes.length, q.note, !!(await Folio.Assets.get(q.likes.find((l) => l.photo).photo))]; }, text);
  rec('ideas.backup', back[0] === 6 && back[1] === 'I prefer bold color.' && back[2], 'restored into a fresh studio: ' + back); await two.browser.close();
  await page.evaluate(() => Folio.go('ideas')); await page.locator('.spark').nth(1).locator('button:text-is("Make three formats")').click(); rec('ideas.make', (await page.inputValue('#ns-title')).startsWith('Idea 4.2'), 'opens the three-format maker with the title filled in'); await page.keyboard.press('Escape');
  await page.evaluate(() => (window.__mode = 'not_granted')); await ask(page); rec('ideas.declined', /starter prompts/.test(await page.textContent('.idea-status')) && await page.locator('.spark').count() === 5, 'declining Claude falls back to starters');
  rec('ideas.no-errors', !errors.length, errors.join(' | ') || 'no console errors'); await browser.close();
};
const without = async () => {
  for (const [w, hh] of [[360, 740], [390, 844]]) {
    const { browser, page, errors } = await start({ ctx: { viewport: { width: w, height: hh }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } });
    await page.screenshot({ path: SH + `ideas-desk-${w}.png` }); await page.click('#desk-ideas'); await page.waitForSelector('#ideas-go'); await page.screenshot({ path: SH + `ideas-new-${w}.png` });
    await page.fill('#like-url', 'https://www.averyveryverylongdomainnameindeedforwrapping.example.com/a/very/long/path'); await page.click('#like-add');
    await page.evaluate(() => (Folio.S.mine.taste.note = 'You like calm.')); await ask(page);
    rec('ideas.starters-' + w, await page.locator('.spark').count() === 5 && /built-in starter/.test(await page.textContent('.idea-status')), 'without Claude, labelled starter prompts');
    await page.evaluate(() => Folio.refresh()); await settle(page, 300);
    const r = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, small: [...document.querySelectorAll('#main button')].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 40).length }));
    rec('ideas.fits-' + w, r.over <= 0 && !r.small, JSON.stringify(r)); await page.screenshot({ path: SH + `ideas-${w}.png`, fullPage: true });
    rec('ideas.no-errors-' + w, !errors.length, errors.join(' | ') || 'no console errors'); await browser.close();
  }
};
Promise.all([withClaude(), without()]).then(() => { console.log(bad ? `${bad} failed` : 'all passed'); process.exit(bad ? 1 : 0); }).catch((e) => { console.log('CRASH', e.message.split('\n').slice(0, 4).join(' ')); process.exit(1); });
