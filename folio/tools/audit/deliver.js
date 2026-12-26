const fs = require('fs');
const { open, pick, settle, URL } = require('./lib');
const OUT = require('path').join(__dirname, '../../deliverables/');
const blobTo = async (page, key, path) => { const b64 = await page.evaluate(async (k) => { const b = Folio[k].blob; const buf = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 8192) s += String.fromCharCode.apply(null, buf.subarray(i, i + 8192)); return btoa(s); }, key); fs.writeFileSync(path, Buffer.from(b64, 'base64')); };
const saved = (page) => page.waitForFunction(() => /Saved/.test(document.getElementById('save-status')?.textContent || ''), null, { timeout: 5000 });
const openAll = (page) => page.evaluate(() => document.querySelectorAll('details.group').forEach((d) => (d.open = true)));
async function exportPiece(page, id, path) {
  await page.evaluate((i) => Folio.go('edit', { id: i }), id); await settle(page, 700); await page.waitForSelector('#f-export', { state: 'attached' }); await openAll(page);
  await page.evaluate(() => (Folio.lastExport = null)); await page.click('#f-export'); await page.waitForSelector('dialog[open] #export-go:not([disabled])'); await page.click('dialog[open] #export-go');
  await page.waitForFunction(() => !!Folio.lastExport); await blobTo(page, 'lastExport', path); console.log(path.split('/').pop(), await page.evaluate(() => Folio.lastExport.name));
}
async function run(tag, vp) {
  const { browser, page, errors } = await open({ ctx: { viewport: vp, deviceScaleFactor: 2, hasTouch: vp.width < 800, isMobile: vp.width < 800 } });
  let n = 0; const shot = async (name) => { await page.evaluate(() => document.querySelectorAll('.toast').forEach((t) => t.remove())); await settle(page, 250); await page.screenshot({ path: `${OUT}previews/${tag}-${String(++n).padStart(2, '0')}-${name}.png` }); };
  await page.evaluate(() => (window.__speakMs = 60000));
  await shot('name');
  await page.fill('#pref-name', 'Mari'); await page.click('button[type=submit]'); await page.waitForSelector('#intro-spoken'); await shot('welcome');
  await page.click('#intro-spoken'); await page.waitForSelector('#setup-byline'); await page.fill('#setup-byline', 'Marigold & Rye'); await settle(page, 500); await shot('spoken-step-identity');
  await page.click('#step-continue'); await pick(page, '#setup-logo', 'logo-white.png'); await settle(page, 700); await shot('logo-on-cover');
  await page.click('#step-continue'); await page.fill('#setup-hex', '#C2553A'); await page.fill('#setup-pantone', 'PANTONE 7618 C'); await settle(page, 400); await shot('color-and-pantone');
  await page.click('#step-continue'); await page.click('#setup-project li:nth-child(1) button');
  await pick(page, '#setup-photo', 'photo.jpg'); await page.fill('#setup-title', 'Five cups, one shelf'); await settle(page, 500); await shot('first-creation');
  await page.click('#preview-my-week'); await page.waitForSelector('.ed-canvas'); await saved(page); await settle(page, 600); await shot('editor-cover');
  await page.click('#tab-story'); await settle(page, 600); await shot('editor-story');
  await page.click('#tab-quote'); await settle(page, 400); await page.fill('#f-quote', 'A shelf is finished when you stop wanting to add to it.'); await page.fill('#f-caption', 'Said over the last firing of the year.'); await saved(page); await settle(page, 400); await shot('editor-quote');
  await page.evaluate(() => Folio.go('desk')); await page.waitForSelector('#desk-action'); await settle(page, 700); await shot('desk');
  await page.click('#desk-action'); await page.waitForSelector('#f-caption'); await settle(page, 300);
  await page.keyboard.type('Five cups, thrown in one sitting and glazed four ways. They go up on the shelf this Friday.'); await saved(page); await shot('finish-caption');
  const ids = await page.evaluate(() => Object.fromEntries(Folio.W().pieces.map((p) => [p.format, p.id])));
  await page.click('#ed-action'); await page.waitForSelector('#export-go:not([disabled])'); await page.click('#export-go');
  await page.waitForFunction(() => /Export complete/.test(document.getElementById('export-state').textContent)); await shot('export-complete');
  if (tag === 'desktop') {
    await blobTo(page, 'lastExport', OUT + 'exports/carousel-cover-1080x1350.png');
    await page.click('dialog[open] button:has-text("Close")'); await settle(page, 400); await settle(page, 300);
    await page.evaluate((i) => Folio.go('edit', { id: i }), ids.story); await page.waitForSelector('#f-caption'); await page.fill('#f-caption', 'Friday, on the shelf.'); await saved(page);
    await exportPiece(page, ids.story, OUT + 'exports/vertical-story-1080x1920.png'); await page.click('dialog[open] button:has-text("Close")'); await settle(page, 400);
    await exportPiece(page, ids.quote, OUT + 'exports/quote-card-1080x1080.png'); await page.click('dialog[open] button:has-text("Close")'); await settle(page, 400);
  } else await page.click('dialog[open] button:has-text("Close")'); await settle(page, 400);
  await page.evaluate(() => Folio.go('week')); await settle(page, 500); if (await page.$('#week-jump')) await page.click('#week-jump'); await settle(page, 700); await shot('week');
  await page.evaluate(() => Folio.go('brand')); await page.click('#btab-colors'); await settle(page, 600); await shot('brand-colors');
  await saved(page); await page.reload(); await page.waitForSelector('#main h1'); await settle(page, 900); await shot('reopened-desk');
  if (tag === 'desktop') {
    await page.evaluate(() => Folio.go('brand')); await page.waitForSelector('#brand-sheet'); await page.click('#brand-sheet'); await page.waitForFunction(() => !!Folio.lastSheet); await blobTo(page, 'lastSheet', OUT + 'brand-sheet-demo-studio.png');
    await page.evaluate(() => Folio.go('help')); await settle(page, 400); await shot('help');
    await page.click('#help-sample'); await settle(page, 900); await shot('sample-desk');
    await page.evaluate(() => { Folio.lastSheet = null; Folio.go('brand'); }); await page.waitForSelector('#brand-sheet'); await settle(page, 500); await shot('sample-brand');
    await page.click('#brand-sheet'); await page.waitForFunction(() => !!Folio.lastSheet); await blobTo(page, 'lastSheet', OUT + 'brand-sheet-sample.png');
    const sp = await page.evaluate(() => Folio.W().pieces.map((p) => [p.format, p.id]));
    const seen = {}; for (const [f, id] of sp) { if (seen[f]) continue; seen[f] = 1; await exportPiece(page, id, `${OUT}exports/sample-${f}.png`); await page.click('dialog[open] button:has-text("Close")'); await settle(page, 400); }
  }
  console.log(tag, 'errors', errors); await browser.close();
}
(async () => { await run('desktop', { width: 1440, height: 900 }); await run('mobile', { width: 390, height: 844 }); })().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
