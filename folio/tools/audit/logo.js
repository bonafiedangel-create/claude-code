/* Logo maker checks. Run: node tools/audit/logo.js */
const { open, pick, settle, SH } = require('./lib');
let bad = 0; const rec = (id, ok, note) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + id + ' — ' + note); };
const saved = (p) => p.waitForFunction(() => /Saved/.test(document.getElementById('save-status')?.textContent || ''), null, { timeout: 5000 });
const logos = (p) => p.evaluate(async () => { const b = Folio.W().brand, o = {}; for (const k of ['primary', 'alternate', 'icon']) { const a = await Folio.Assets.get(b.logos[k]); o[k] = a && { id: b.logos[k], name: a.rec.name, type: a.rec.type, w: a.rec.w, h: a.rec.h, lum: a.rec.lum }; } return o; });
const toLogo = async (page, byline) => {
  await page.click('button:text-is("Skip")'); await page.click('#intro-read'); await page.waitForSelector('#setup-byline');
  if (byline) { await page.fill('#setup-byline', byline); await page.click('#step-continue'); } else await page.click('#step-skip');
  await page.waitForSelector('#setup-logo-make');
};
(async () => {
  let { browser, page, errors } = await open({ ctx: { deviceScaleFactor: 2 } });
  await toLogo(page, 'Marigold & Rye'); await page.screenshot({ path: SH + 'logo-step.png' });
  rec('logo.offered', await page.isVisible('#setup-logo-make') && await page.isDisabled('#step-continue'), 'the Logo step offers "Make one for me" beside the upload');
  await page.click('#setup-logo-make'); await page.waitForSelector('#mk-use'); await settle(page, 400);
  rec('logo.prefilled', await page.inputValue('#mk-name') === 'Marigold & Rye', 'name carried over from step 1');
  rec('logo.six-different', await page.evaluate(() => { const u = [...document.querySelectorAll('.mk-face canvas')].map((c) => c.toDataURL()); return u.length === 6 && new Set(u).size === 6; }), 'six options drawn, all different');
  await page.screenshot({ path: SH + 'logo-maker-light.png' });
  await page.keyboard.press('ArrowRight'); rec('logo.keyboard', await page.isChecked('#mk-italic'), 'arrow key moves the choice');
  await page.click('#mk-tone-dark'); await settle(page, 200); await page.screenshot({ path: SH + 'logo-maker-dark.png' }); await page.click('#mk-tone-light');
  await page.click('#mk-use'); await page.waitForSelector('.dlg', { state: 'detached' }); await settle(page, 900);
  const a = await logos(page);
  rec('logo.saved', a.primary && a.alternate && a.icon && a.primary.type === 'image/png' && a.primary.w >= 800 && a.primary.lum > 0.8 && a.alternate.lum < 0.2, JSON.stringify(a));
  await page.screenshot({ path: SH + 'logo-on-cover.png' });
  rec('logo.step-opens', await page.isEnabled('#step-continue'), 'Continue is available');
  await page.click('.toast button:text-is("Undo")'); await settle(page, 300);
  rec('logo.undo', (await logos(page)).primary === null, 'Undo returns to no logo');
  await page.click('#setup-logo-make'); await page.click('label:has(#mk-stacked)'); await page.click('#mk-use'); await page.waitForSelector('.dlg', { state: 'detached' });
  await page.click('#step-continue'); await page.fill('#setup-hex', '#C2553A'); await page.click('#step-continue'); await page.click('#setup-project li:nth-child(1) button');
  await pick(page, '#setup-photo', 'photo.jpg'); await page.fill('#setup-title', 'Five cups, one shelf'); await page.click('#preview-my-week'); await page.waitForSelector('.ed-canvas'); await saved(page);
  const low = await page.evaluate(async () => { const o = []; for (const p of Folio.W().pieces) { const c = document.createElement('canvas'); const i = await Folio.paint(c, p, {}); o.push([p.format, p.look.logo.variant, i.logoLow]); c.id = 'x-' + p.format; c.style = 'height:600px'; document.body.append(c); } return o; });
  rec('logo.visible-on-set', low.every((l) => !l[2]), JSON.stringify(low));
  await page.evaluate(() => { const d = document.createElement('div'); d.id = 'xx'; d.style = 'position:fixed;inset:0;z-index:99;background:#888;display:flex;gap:10px'; ['cover', 'story', 'quote'].forEach((f) => d.append(document.getElementById('x-' + f))); document.body.append(d); });
  await page.screenshot({ path: SH + 'logo-set.png' });
  const before = await logos(page); await page.reload(); await page.waitForSelector('#main h1');
  rec('logo.refresh', JSON.stringify(await logos(page)) === JSON.stringify(before), 'identical after refresh');
  const text = await page.evaluate(async () => { const b = await Folio.buildBackup(); return typeof b === 'string' ? b : b.text ? await b.text() : JSON.stringify(b); });
  const two = await open(); const back = await two.page.evaluate(async (t) => { const r = await Folio.readBackup(new File([t], 'b.json', { type: 'application/json' })); await Folio.applyBackup(r); const o = []; const b = Folio.S.mine.brand; for (const k of ['primary', 'alternate', 'icon']) { const a = await Folio.Assets.get(b.logos[k]); o.push(a && a.img.naturalWidth); } return o; }, text);
  rec('logo.backup', back.every(Boolean) && back[0] === before.primary.w, 'restored into a fresh studio: ' + back); await two.browser.close();

  // Brand page: brand color, and an uploaded alternate is left alone
  await page.evaluate(() => Folio.go('brand', { tab: 'logos' })); await page.waitForSelector('#logo-make');
  await pick(page, '#logo-alternate', 'logo-white.png'); await settle(page, 500);
  await page.click('#logo-make'); await page.click('#mk-tone-brand'); await page.click('label:has(#mk-block)'); await settle(page, 200); await page.screenshot({ path: SH + 'logo-maker-brand.png' });
  await page.click('#mk-use'); await page.waitForSelector('.dlg', { state: 'detached' }); await settle(page, 600);
  const b = await logos(page);
  rec('logo.keeps-upload', b.alternate.name === 'logo-white.png' && b.primary.id !== before.primary.id, 'uploaded alternate kept, primary replaced');
  await page.screenshot({ path: SH + 'logo-brand.png' });
  rec('logo.no-errors', !errors.length, errors.join(' | ') || 'no console errors'); await browser.close();

  // Names: none, one word, very long, accents, non-Latin, emoji
  ({ browser, page, errors } = await open({ ctx: { viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } }));
  await toLogo(page, ''); await page.click('#setup-logo-make'); await page.waitForSelector('#mk-use');
  rec('logo.empty-name', await page.isDisabled('#mk-use') && /Type a name/.test(await page.textContent('.dlg')), 'no name: asks for one, button off');
  for (const [k, n] of [['one', 'Folio'], ['long', 'The Extraordinarily Long-Named Ceramics Workshop and Supper Club of Northern Brooklyn'], ['accent', 'Éloïse Brûlé'], ['greek', 'Ελένη Παππά'], ['unbroken', 'Donaudampfschifffahrtsgesellschaft'], ['person', 'Mari']]) {
    await page.fill('#mk-name', n); await settle(page, 250);
    const r = await page.evaluate(() => ({ n: document.querySelectorAll('.mk-face canvas').length, over: [...document.querySelectorAll('.mk-face')].some((f) => { const c = f.querySelector('canvas').getBoundingClientRect(), b = f.getBoundingClientRect(); return c.left < b.left || c.right > b.right + 1 || c.top < b.top || c.bottom > b.bottom + 1 || c.width < 8; }), wide: document.documentElement.scrollWidth > innerWidth }));
    rec('logo.name-' + k, r.n === 6 && !r.over && !r.wide, JSON.stringify(r)); await page.screenshot({ path: SH + `logo-360-${k}.png` });
  }
  rec('logo.no-errors-360', !errors.length, errors.join(' | ') || 'no console errors'); await browser.close();
  console.log(bad ? `${bad} failed` : 'all passed'); process.exit(bad ? 1 : 0);
})();
